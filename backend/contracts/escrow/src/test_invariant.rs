extern crate std;

use super::test::*;
use super::*;
use proptest::prelude::*;
use soroban_sdk::vec;

#[derive(Clone, Debug)]
enum Step {
    Submit(u32),
    Approve(u32),
    Dispute(u32, bool),
    Claim(u32),
    Refund(u32),
    Resolve(u32, u8),
    Agree(u32, bool, u8),
    Expire(u32, bool),
    Wait(u64),
}

fn step() -> impl Strategy<Value = Step> {
    let i = 0u32..3;
    prop_oneof![
        3 => i.clone().prop_map(Step::Submit),
        1 => i.clone().prop_map(Step::Approve),
        3 => (i.clone(), any::<bool>()).prop_map(|(i, c)| Step::Dispute(i, c)),
        2 => i.clone().prop_map(Step::Claim),
        2 => i.clone().prop_map(Step::Refund),
        1 => (i.clone(), 0u8..=100).prop_map(|(i, p)| Step::Resolve(i, p)),
        2 => (i.clone(), any::<bool>(), 0u8..3).prop_map(|(i, c, p)| Step::Agree(i, c, p * 50)),
        1 => (i, any::<bool>()).prop_map(|(i, c)| Step::Expire(i, c)),
        3 => (1u64..6 * DAY).prop_map(Step::Wait),
    ]
}

fn open_total(a: &Agreement) -> i128 {
    a.milestones
        .iter()
        .filter(|m| !matches!(m.status, MilestoneStatus::Released | MilestoneStatus::Refunded))
        .map(|m| m.amount)
        .sum()
}

proptest! {
    #![proptest_config(ProptestConfig { cases: 128, failure_persistence: None, ..Default::default() })]

    // Whatever happens, held money equals open milestones, and one side can always finish.
    #[test]
    fn money_is_conserved_and_never_stuck(
        amounts in proptest::array::uniform3(1i128..1_000 * USDC),
        steps in proptest::collection::vec(step(), 1..25),
    ) {
        let s = setup();
        let id = s.create(vec![
            &s.env,
            s.milestone(amounts[0], 3, 2),
            s.milestone(amounts[1], 6, 2),
            s.milestone(amounts[2], 9, 2),
        ]);
        s.escrow.fund(&id);
        let total: i128 = amounts.iter().sum();
        let client_start = s.usdc.balance(&s.client);
        let party = |is_client: bool| if is_client { &s.client } else { &s.freelancer };

        let check = || {
            let a = s.escrow.get(&id);
            let held = s.usdc.balance(&s.escrow.address);
            assert_eq!(held, open_total(&a));
            let paid: i128 = a.milestones.iter().map(|m| m.paid).sum();
            assert_eq!(s.usdc.balance(&s.freelancer), paid);
            assert_eq!(s.usdc.balance(&s.client) - client_start, total - held - paid);
        };

        for step in steps {
            match step {
                Step::Submit(i) => { let _ = s.escrow.try_submit(&id, &i, &s.file()); }
                Step::Approve(i) => { let _ = s.escrow.try_approve(&id, &i); }
                Step::Dispute(i, c) => { let _ = s.escrow.try_dispute(party(c), &id, &i); }
                Step::Claim(i) => { let _ = s.escrow.try_claim_on_silence(&id, &i); }
                Step::Refund(i) => { let _ = s.escrow.try_refund(&id, &i); }
                Step::Resolve(i, p) => {
                    let share = amounts[i as usize] * p as i128 / 100;
                    let _ = s.escrow.try_resolve(&id, &i, &share);
                }
                Step::Agree(i, c, p) => {
                    let share = amounts[i as usize] * p as i128 / 100;
                    let _ = s.escrow.try_agree_split(party(c), &id, &i, &share);
                }
                Step::Expire(i, c) => { let _ = s.escrow.try_expire_dispute(party(c), &id, &i); }
                Step::Wait(t) => s.pass(t),
            }
            check();
        }

        // Liveness: with everyone else silent, each milestone still closes.
        s.pass(60 * DAY);
        for i in 0..3u32 {
            match s.escrow.get(&id).milestones.get(i).unwrap().status {
                MilestoneStatus::Pending => s.escrow.refund(&id, &i),
                MilestoneStatus::Submitted => s.escrow.claim_on_silence(&id, &i),
                MilestoneStatus::Disputed => s.escrow.expire_dispute(&s.client, &id, &i),
                _ => {}
            }
        }
        check();
        assert_eq!(s.usdc.balance(&s.escrow.address), 0);
    }
}
