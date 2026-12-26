extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, IssuerFlags, Ledger, MockAuth, MockAuthInvoke, StellarAssetContract},
    token::{StellarAssetClient, TokenClient},
    vec, IntoVal,
};

pub const DAY: u64 = 86_400;
pub const T0: u64 = 1_800_000_000;
pub const ARBITER_WINDOW: u64 = 7 * DAY;
pub const USDC: i128 = 10_000_000;

pub struct Setup {
    pub env: Env,
    pub escrow: EscrowClient<'static>,
    pub usdc: TokenClient<'static>,
    pub asset: StellarAssetContract,
    pub freelancer: Address,
    pub client: Address,
    pub arbiter: Address,
}

pub fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(T0);
    let asset = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let client = Address::generate(&env);
    StellarAssetClient::new(&env, &asset.address()).mint(&client, &(1_000_000 * USDC));
    let id = env.register(Escrow, (asset.address(), ARBITER_WINDOW));
    Setup {
        escrow: EscrowClient::new(&env, &id),
        usdc: TokenClient::new(&env, &asset.address()),
        asset,
        freelancer: Address::generate(&env),
        client,
        arbiter: Address::generate(&env),
        env,
    }
}

impl Setup {
    pub fn milestone(&self, amount: i128, days: u64, review_days: u64) -> MilestoneInput {
        MilestoneInput {
            brief: BytesN::from_array(&self.env, &[7; 32]),
            amount,
            deadline: self.env.ledger().timestamp() + days * DAY,
            review_window: review_days * DAY,
        }
    }

    pub fn create(&self, milestones: Vec<MilestoneInput>) -> u32 {
        self.escrow.create(&self.freelancer, &self.client, &self.arbiter, &milestones)
    }

    // Two milestones: 100 USDC due in 10 days, 50 USDC due in 20, 5 day reviews.
    fn funded(&self) -> u32 {
        let id = self.create(vec![
            &self.env,
            self.milestone(100 * USDC, 10, 5),
            self.milestone(50 * USDC, 20, 5),
        ]);
        self.escrow.fund(&id);
        id
    }

    fn disputed(&self) -> u32 {
        let id = self.funded();
        self.escrow.submit(&id, &0, &self.file());
        self.escrow.dispute(&self.client, &id, &0);
        id
    }

    pub fn file(&self) -> BytesN<32> {
        BytesN::from_array(&self.env, &[9; 32])
    }

    pub fn pass(&self, seconds: u64) {
        self.env.ledger().set_timestamp(self.env.ledger().timestamp() + seconds);
    }

    fn held(&self) -> i128 {
        self.usdc.balance(&self.escrow.address)
    }

    fn m(&self, id: u32, index: u32) -> Milestone {
        self.escrow.get(&id).milestones.get(index).unwrap()
    }
}

macro_rules! fails {
    ($call:expr, $err:expr) => {
        assert_eq!($call.err().unwrap().unwrap(), $err)
    };
}

#[test]
fn create_stores_terms_and_moves_nothing() {
    let s = setup();
    let id = s.create(vec![&s.env, s.milestone(100 * USDC, 10, 5), s.milestone(50 * USDC, 20, 5)]);
    let a = s.escrow.get(&id);
    assert_eq!((id, a.total, a.status), (1, 150 * USDC, AgreementStatus::Draft));
    assert_eq!(s.held(), 0);
    assert_eq!(s.escrow.count(), 1);
}

#[test]
fn terms_hash_covers_every_term() {
    let s = setup();
    let base = s.milestone(100 * USDC, 10, 5);
    let hash = |m: &MilestoneInput| s.escrow.get(&s.create(vec![&s.env, m.clone()])).terms_hash;
    let original = hash(&base);
    assert_eq!(original, hash(&base));
    let mut brief = base.clone();
    brief.brief = s.file();
    let mut amount = base.clone();
    amount.amount += 1;
    let mut deadline = base.clone();
    deadline.deadline += 1;
    let mut review = base.clone();
    review.review_window += 1;
    for changed in [brief, amount, deadline, review] {
        assert_ne!(original, hash(&changed));
    }
}

#[test]
fn create_rejects_bad_terms() {
    let s = setup();
    let good = s.milestone(USDC, 10, 5);
    let try_with = |m: MilestoneInput| {
        s.escrow.try_create(&s.freelancer, &s.client, &s.arbiter, &vec![&s.env, m])
    };
    let mut m = good.clone();
    m.amount = 0;
    fails!(try_with(m.clone()), Error::BadAmount);
    m.amount = MAX_AMOUNT + 1;
    fails!(try_with(m), Error::BadAmount);
    let mut m = good.clone();
    m.deadline = T0;
    fails!(try_with(m.clone()), Error::BadDeadline);
    m.deadline = u64::MAX;
    fails!(try_with(m), Error::BadDeadline);
    let mut m = good.clone();
    m.review_window = MIN_WINDOW - 1;
    fails!(try_with(m.clone()), Error::BadReviewWindow);
    m.review_window = u64::MAX;
    fails!(try_with(m), Error::BadReviewWindow);

    let one = vec![&s.env, good.clone()];
    fails!(s.escrow.try_create(&s.client, &s.client, &s.arbiter, &one), Error::PartiesNotDistinct);
    fails!(s.escrow.try_create(&s.freelancer, &s.client, &s.client, &one), Error::PartiesNotDistinct);
    fails!(
        s.escrow.try_create(&s.freelancer, &s.client, &s.freelancer, &one),
        Error::PartiesNotDistinct
    );
    fails!(
        s.escrow.try_create(&s.freelancer, &s.client, &s.arbiter, &vec![&s.env]),
        Error::BadMilestoneCount
    );
    let mut many = vec![&s.env];
    for _ in 0..=MAX_MILESTONES {
        many.push_back(good.clone());
    }
    fails!(
        s.escrow.try_create(&s.freelancer, &s.client, &s.arbiter, &many),
        Error::BadMilestoneCount
    );
}

#[test]
fn fund_locks_total_once() {
    let s = setup();
    let id = s.funded();
    assert_eq!(s.held(), 150 * USDC);
    fails!(s.escrow.try_fund(&id), Error::NotDraft);
    fails!(s.escrow.try_fund(&99), Error::AgreementNotFound);
}

#[test]
fn fund_rejects_stale_terms() {
    let s = setup();
    let id = s.create(vec![&s.env, s.milestone(USDC, 1, 5)]);
    s.pass(DAY);
    fails!(s.escrow.try_fund(&id), Error::TooLate);
}

#[test]
fn nothing_works_before_funding() {
    let s = setup();
    let id = s.create(vec![&s.env, s.milestone(USDC, 1, 5)]);
    fails!(s.escrow.try_submit(&id, &0, &s.file()), Error::NotFunded);
    s.pass(2 * DAY);
    fails!(s.escrow.try_refund(&id, &0), Error::NotFunded);
}

#[test]
fn cancel_only_before_funding() {
    let s = setup();
    let id = s.create(vec![&s.env, s.milestone(USDC, 1, 5)]);
    fails!(s.escrow.try_cancel(&s.arbiter, &id), Error::NotAParty);
    s.escrow.cancel(&s.client, &id);
    fails!(s.escrow.try_fund(&id), Error::NotDraft);
    let funded = s.funded();
    fails!(s.escrow.try_cancel(&s.freelancer, &funded), Error::NotDraft);
}

#[test]
fn approve_pays_freelancer_once() {
    let s = setup();
    let id = s.funded();
    fails!(s.escrow.try_approve(&id, &0), Error::WrongStatus);
    s.escrow.submit(&id, &0, &s.file());
    s.escrow.approve(&id, &0);
    assert_eq!(s.usdc.balance(&s.freelancer), 100 * USDC);
    assert_eq!(s.held(), 50 * USDC);
    let m = s.m(id, 0);
    assert_eq!((m.status, m.paid, m.closed_at), (MilestoneStatus::Released, 100 * USDC, T0));
    fails!(s.escrow.try_approve(&id, &0), Error::WrongStatus);
    fails!(s.escrow.try_claim_on_silence(&id, &0), Error::WrongStatus);
    fails!(s.escrow.try_approve(&id, &9), Error::MilestoneNotFound);
}

#[test]
fn silence_claim_opens_exactly_when_review_ends() {
    let s = setup();
    let id = s.funded();
    s.escrow.submit(&id, &0, &s.file());
    s.pass(5 * DAY - 1);
    fails!(s.escrow.try_claim_on_silence(&id, &0), Error::TooEarly);
    s.pass(1);
    fails!(s.escrow.try_dispute(&s.client, &id, &0), Error::TooLate);
    s.escrow.claim_on_silence(&id, &0);
    assert_eq!(s.usdc.balance(&s.freelancer), 100 * USDC);
}

#[test]
fn deadline_flips_from_submit_to_refund() {
    let s = setup();
    let id = s.funded();
    let before = s.usdc.balance(&s.client);
    s.pass(10 * DAY - 1);
    fails!(s.escrow.try_refund(&id, &0), Error::TooEarly);
    s.pass(1);
    fails!(s.escrow.try_submit(&id, &0, &s.file()), Error::TooLate);
    s.escrow.refund(&id, &0);
    assert_eq!(s.usdc.balance(&s.client), before + 100 * USDC);
    // The other milestone is untouched.
    assert_eq!(s.m(id, 1).status, MilestoneStatus::Pending);
    assert_eq!(s.held(), 50 * USDC);
}

#[test]
fn delivered_work_cannot_be_refunded() {
    let s = setup();
    let id = s.funded();
    s.escrow.submit(&id, &0, &s.file());
    s.pass(30 * DAY);
    fails!(s.escrow.try_refund(&id, &0), Error::WrongStatus);
}

#[test]
fn either_side_can_dispute_but_not_outsiders() {
    let s = setup();
    let id = s.funded();
    s.escrow.submit(&id, &0, &s.file());
    s.escrow.submit(&id, &1, &s.file());
    fails!(s.escrow.try_dispute(&s.arbiter, &id, &0), Error::NotAParty);
    s.escrow.dispute(&s.client, &id, &0);
    s.escrow.dispute(&s.freelancer, &id, &1);
    s.pass(6 * DAY);
    fails!(s.escrow.try_claim_on_silence(&id, &0), Error::WrongStatus);
}

#[test]
fn arbiter_split_adds_up() {
    let s = setup();
    let id = s.disputed();
    let before = s.usdc.balance(&s.client);
    fails!(s.escrow.try_resolve(&id, &0, &-1), Error::BadSplit);
    fails!(s.escrow.try_resolve(&id, &0, &(100 * USDC + 1)), Error::BadSplit);
    s.escrow.resolve(&id, &0, &(60 * USDC));
    assert_eq!(s.usdc.balance(&s.freelancer), 60 * USDC);
    assert_eq!(s.usdc.balance(&s.client), before + 40 * USDC);
    assert_eq!(s.m(id, 0).paid, 60 * USDC);
}

#[test]
fn arbiter_giving_zero_is_a_refund() {
    let s = setup();
    let id = s.disputed();
    s.escrow.resolve(&id, &0, &0);
    assert_eq!(s.m(id, 0).status, MilestoneStatus::Refunded);
}

#[test]
fn client_can_drop_a_dispute() {
    let s = setup();
    let id = s.disputed();
    s.escrow.approve(&id, &0);
    assert_eq!(s.usdc.balance(&s.freelancer), 100 * USDC);
}

#[test]
fn split_needs_the_same_number_from_both_sides() {
    let s = setup();
    let id = s.disputed();
    s.escrow.agree_split(&s.client, &id, &0, &(30 * USDC));
    s.escrow.agree_split(&s.client, &id, &0, &(30 * USDC));
    assert_eq!(s.m(id, 0).status, MilestoneStatus::Disputed);
    s.escrow.agree_split(&s.freelancer, &id, &0, &(70 * USDC));
    assert_eq!(s.m(id, 0).status, MilestoneStatus::Disputed);
    s.escrow.agree_split(&s.client, &id, &0, &(70 * USDC));
    assert_eq!(s.usdc.balance(&s.freelancer), 70 * USDC);
    fails!(s.escrow.try_agree_split(&s.client, &id, &0, &0), Error::WrongStatus);
}

#[test]
fn silent_arbiter_cannot_freeze_money() {
    let s = setup();
    let id = s.create(vec![&s.env, s.milestone(101, 10, 5)]);
    s.escrow.fund(&id);
    s.escrow.submit(&id, &0, &s.file());
    s.escrow.dispute(&s.client, &id, &0);
    s.pass(ARBITER_WINDOW - 1);
    fails!(s.escrow.try_expire_dispute(&s.client, &id, &0), Error::TooEarly);
    s.pass(1);
    fails!(s.escrow.try_resolve(&id, &0, &0), Error::TooLate);
    fails!(s.escrow.try_expire_dispute(&s.arbiter, &id, &0), Error::NotAParty);
    s.escrow.expire_dispute(&s.freelancer, &id, &0);
    assert_eq!(s.usdc.balance(&s.freelancer), 50);
    assert_eq!(s.held(), 0);
}

#[test]
fn a_blocked_receiver_cannot_block_the_other_side() {
    let s = setup();
    let id = s.disputed();
    let before = s.usdc.balance(&s.client);
    s.asset.issuer().set_flag(IssuerFlags::RevocableFlag);
    let admin = StellarAssetClient::new(&s.env, &s.asset.address());
    admin.set_authorized(&s.freelancer, &false);

    s.escrow.resolve(&id, &0, &(60 * USDC));
    assert_eq!(s.usdc.balance(&s.client), before + 40 * USDC);
    assert_eq!(s.escrow.owed(&s.freelancer), 60 * USDC);
    // Still blocked: the withdrawal reverts and the credit survives.
    assert!(s.escrow.try_withdraw(&s.freelancer).is_err());
    assert_eq!(s.escrow.owed(&s.freelancer), 60 * USDC);

    admin.set_authorized(&s.freelancer, &true);
    assert_eq!(s.escrow.withdraw(&s.freelancer), 60 * USDC);
    assert_eq!(s.usdc.balance(&s.freelancer), 60 * USDC);
    fails!(s.escrow.try_withdraw(&s.freelancer), Error::NothingOwed);
}

// Each action refuses the wrong signer, then succeeds and asks only for the right one.
#[test]
fn each_action_needs_the_right_signature() {
    for case in 0..11 {
        let s = setup();
        let env = &s.env;
        let id = s.disputed();
        let draft = s.create(vec![env, s.milestone(USDC, 30, 5)]);
        let (f, c, a) = (s.freelancer.clone(), s.client.clone(), s.arbiter.clone());
        let (name, wrong, right, args): (&str, Address, Address, Vec<soroban_sdk::Val>) = match case {
            0 => ("fund", f, c, (draft,).into_val(env)),
            1 => ("submit", c, f, (id, 1u32, s.file()).into_val(env)),
            2 => ("approve", f, c, (id, 0u32).into_val(env)),
            3 => ("resolve", c, a, (id, 0u32, 0i128).into_val(env)),
            4 => {
                s.pass(20 * DAY);
                ("refund", f, c, (id, 1u32).into_val(env))
            }
            5 => {
                s.escrow.submit(&id, &1, &s.file());
                ("dispute", f, c.clone(), (c, id, 1u32).into_val(env))
            }
            6 => ("agree_split", f, c.clone(), (c, id, 0u32, 0i128).into_val(env)),
            7 => ("cancel", f, c.clone(), (c, draft).into_val(env)),
            8 => {
                s.escrow.submit(&id, &1, &s.file());
                s.pass(5 * DAY);
                ("claim_on_silence", c, f, (id, 1u32).into_val(env))
            }
            9 => {
                s.pass(ARBITER_WINDOW);
                ("expire_dispute", c, f.clone(), (f, id, 0u32).into_val(env))
            }
            _ => {
                let terms = vec![env, s.milestone(USDC, 30, 5)];
                ("create", c.clone(), f.clone(), (f, c, a, terms).into_val(env))
            }
        };
        let call = || {
            env.try_invoke_contract::<soroban_sdk::Val, soroban_sdk::Error>(
                &s.escrow.address,
                &soroban_sdk::Symbol::new(env, name),
                args.clone(),
            )
        };
        env.mock_auths(&[MockAuth {
            address: &wrong,
            invoke: &MockAuthInvoke {
                contract: &s.escrow.address,
                fn_name: name,
                args: args.clone(),
                sub_invokes: &[],
            },
        }]);
        assert!(call().is_err(), "{name} accepted the wrong signer");

        env.mock_all_auths();
        assert!(call().is_ok(), "{name} refused the right signer");
        let signers: std::vec::Vec<Address> = env.auths().into_iter().map(|(who, _)| who).collect();
        assert_eq!(signers, std::vec![right], "{name}");
    }
}

// The caller of `withdraw` is also the receiver, so this checks nobody can trigger it for someone else.
#[test]
fn only_the_owner_collects_held_money_and_it_adds_up() {
    let s = setup();
    let id = s.disputed();
    s.escrow.submit(&id, &1, &s.file());
    s.asset.issuer().set_flag(IssuerFlags::RevocableFlag);
    let admin = StellarAssetClient::new(&s.env, &s.asset.address());
    admin.set_authorized(&s.freelancer, &false);
    s.escrow.approve(&id, &0);
    s.escrow.approve(&id, &1);
    assert_eq!(s.escrow.owed(&s.freelancer), 150 * USDC);

    admin.set_authorized(&s.freelancer, &true);
    s.env.mock_auths(&[MockAuth {
        address: &s.client,
        invoke: &MockAuthInvoke {
            contract: &s.escrow.address,
            fn_name: "withdraw",
            args: (s.freelancer.clone(),).into_val(&s.env),
            sub_invokes: &[],
        },
    }]);
    assert!(s.escrow.try_withdraw(&s.freelancer).is_err());
    s.env.mock_all_auths();
    s.escrow.withdraw(&s.freelancer);
    assert_eq!((s.usdc.balance(&s.freelancer), s.held()), (150 * USDC, 0));
}

// All agreements share one balance, so one of them must never reach another's money.
#[test]
fn agreements_never_touch_each_others_money() {
    let s = setup();
    let (a, b) = (s.disputed(), s.funded());
    s.escrow.resolve(&a, &0, &(100 * USDC));
    s.pass(20 * DAY);
    s.escrow.refund(&a, &1);
    assert_eq!(s.held(), 150 * USDC);
    fails!(s.escrow.try_refund(&a, &1), Error::WrongStatus);
    fails!(s.escrow.try_resolve(&a, &0, &0), Error::WrongStatus);
    fails!(s.escrow.try_expire_dispute(&s.client, &a, &0), Error::WrongStatus);
    assert_eq!((s.held(), s.m(b, 0).status), (150 * USDC, MilestoneStatus::Pending));
}

// Every wrong move from every state, including ones the happy paths never try.
#[test]
fn actions_from_the_wrong_state_are_refused() {
    let s = setup();
    let id = s.funded();
    fails!(s.escrow.try_dispute(&s.client, &id, &0), Error::WrongStatus);
    fails!(s.escrow.try_claim_on_silence(&id, &0), Error::WrongStatus);
    fails!(s.escrow.try_resolve(&id, &0, &0), Error::WrongStatus);
    fails!(s.escrow.try_agree_split(&s.client, &id, &0, &0), Error::WrongStatus);
    s.escrow.submit(&id, &0, &s.file());
    fails!(s.escrow.try_submit(&id, &0, &s.file()), Error::WrongStatus);
    fails!(s.escrow.try_resolve(&id, &0, &0), Error::WrongStatus);
    fails!(s.escrow.try_agree_split(&s.freelancer, &id, &0, &0), Error::WrongStatus);
    fails!(s.escrow.try_expire_dispute(&s.client, &id, &0), Error::WrongStatus);
    s.escrow.dispute(&s.client, &id, &0);
    fails!(s.escrow.try_dispute(&s.client, &id, &0), Error::WrongStatus);
    fails!(s.escrow.try_agree_split(&s.arbiter, &id, &0, &0), Error::NotAParty);
    fails!(s.escrow.try_agree_split(&s.client, &id, &0, &-1), Error::BadSplit);
    fails!(s.escrow.try_agree_split(&s.client, &id, &0, &(100 * USDC + 1)), Error::BadSplit);
}
