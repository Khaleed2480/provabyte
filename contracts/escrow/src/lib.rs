#![no_std]
//! Provabyte escrow: every milestone is a promise with two clocks.
//! There is no admin, no upgrade path and no pause.

mod events;
mod types;

#[cfg(test)]
mod test;
#[cfg(test)]
mod test_invariant;

use soroban_sdk::{
    contract, contractimpl, panic_with_error, token, xdr::ToXdr, Address, BytesN, Env, Vec,
};

pub use types::*;

pub const MAX_MILESTONES: u32 = 20;
/// Short enough to demo a silence claim live; the UI defaults to days.
pub const MIN_WINDOW: u64 = 60;
pub const MAX_WINDOW: u64 = 90 * 86_400;
pub const MAX_DEADLINE_AHEAD: u64 = 2 * 365 * 86_400;
/// Per milestone cap, so totals can never overflow.
pub const MAX_AMOUNT: i128 = 1_000_000_000_000_000_000;
/// About 30 days of 5 second ledgers. Expired entries can always be restored.
pub const KEEP_LEDGERS: u32 = 30 * 17_280;

#[contract]
pub struct Escrow;

#[contractimpl]
impl Escrow {
    /// Token and arbiter window are fixed forever at deploy time.
    pub fn __constructor(env: Env, token: Address, arbiter_window: u64) {
        if !(MIN_WINDOW..=MAX_WINDOW).contains(&arbiter_window) {
            panic_with_error!(&env, Error::BadArbiterWindow);
        }
        let store = env.storage().instance();
        store.set(&DataKey::Token, &token);
        store.set(&DataKey::ArbiterWindow, &arbiter_window);
        store.set(&DataKey::Count, &0u32);
    }

    /// Freelancer proposes terms. They cannot be edited afterwards.
    pub fn create(
        env: Env,
        freelancer: Address,
        client: Address,
        arbiter: Address,
        milestones: Vec<MilestoneInput>,
    ) -> Result<u32, Error> {
        freelancer.require_auth();
        if freelancer == client || freelancer == arbiter || client == arbiter {
            return Err(Error::PartiesNotDistinct);
        }
        if milestones.is_empty() || milestones.len() > MAX_MILESTONES {
            return Err(Error::BadMilestoneCount);
        }

        let now = env.ledger().timestamp();
        let mut total: i128 = 0;
        let mut stored: Vec<Milestone> = Vec::new(&env);
        for m in milestones.iter() {
            check_milestone(&m, now)?;
            total += m.amount;
            stored.push_back(Milestone {
                brief: m.brief,
                amount: m.amount,
                deadline: m.deadline,
                review_window: m.review_window,
                status: MilestoneStatus::Pending,
                submitted_at: 0,
                disputed_at: 0,
                closed_at: 0,
                paid: 0,
                deliverable: None,
                split_by: None,
                split_amount: 0,
            });
        }

        let terms = Terms {
            freelancer: freelancer.clone(),
            client: client.clone(),
            arbiter: arbiter.clone(),
            milestones,
        };
        let terms_hash: BytesN<32> = env.crypto().sha256(&terms.to_xdr(&env)).into();

        let id = Self::count(env.clone()) + 1;
        env.storage().instance().set(&DataKey::Count, &id);
        save(
            &env,
            &Agreement {
                id,
                freelancer: freelancer.clone(),
                client: client.clone(),
                arbiter,
                status: AgreementStatus::Draft,
                total,
                terms_hash: terms_hash.clone(),
                milestones: stored,
            },
        );
        events::Created { id, freelancer, client, total, terms_hash }.publish(&env);
        Ok(id)
    }

    /// Client accepts the terms and deposits the full total.
    pub fn fund(env: Env, id: u32) -> Result<(), Error> {
        let mut a = load(&env, id)?;
        a.client.require_auth();
        if a.status != AgreementStatus::Draft {
            return Err(Error::NotDraft);
        }
        // Stale terms: a deadline already passed, so work could not be delivered.
        let now = env.ledger().timestamp();
        if a.milestones.iter().any(|m| now >= m.deadline) {
            return Err(Error::TooLate);
        }
        a.status = AgreementStatus::Funded;
        save(&env, &a);
        token_client(&env).transfer(&a.client, &env.current_contract_address(), &a.total);
        events::Funded { id, total: a.total }.publish(&env);
        Ok(())
    }

    /// Either side walks away before any money is deposited.
    pub fn cancel(env: Env, caller: Address, id: u32) -> Result<(), Error> {
        caller.require_auth();
        let mut a = load(&env, id)?;
        expect_party(&a, &caller)?;
        if a.status != AgreementStatus::Draft {
            return Err(Error::NotDraft);
        }
        a.status = AgreementStatus::Cancelled;
        save(&env, &a);
        events::Cancelled { id, by: caller }.publish(&env);
        Ok(())
    }

    /// Freelancer delivers before the deadline. This starts the review clock.
    pub fn submit(env: Env, id: u32, index: u32, deliverable: BytesN<32>) -> Result<(), Error> {
        let (mut a, mut m) = load_open(&env, id, index)?;
        a.freelancer.require_auth();
        expect(&m, MilestoneStatus::Pending)?;
        let now = env.ledger().timestamp();
        if now >= m.deadline {
            return Err(Error::TooLate);
        }
        m.status = MilestoneStatus::Submitted;
        m.submitted_at = now;
        m.deliverable = Some(deliverable.clone());
        a.milestones.set(index, m);
        save(&env, &a);
        events::Submitted { id, index, deliverable }.publish(&env);
        Ok(())
    }

    /// Client releases a delivered milestone. Also works to drop a dispute.
    pub fn approve(env: Env, id: u32, index: u32) -> Result<(), Error> {
        let (a, m) = load_open(&env, id, index)?;
        a.client.require_auth();
        if m.status != MilestoneStatus::Submitted && m.status != MilestoneStatus::Disputed {
            return Err(Error::WrongStatus);
        }
        let amount = m.amount;
        close(&env, a, index, m, amount);
        Ok(())
    }

    /// Either side objects inside the review window. The milestone is frozen.
    pub fn dispute(env: Env, caller: Address, id: u32, index: u32) -> Result<(), Error> {
        caller.require_auth();
        let (mut a, mut m) = load_open(&env, id, index)?;
        expect_party(&a, &caller)?;
        expect(&m, MilestoneStatus::Submitted)?;
        let now = env.ledger().timestamp();
        if now >= m.submitted_at + m.review_window {
            return Err(Error::TooLate);
        }
        m.status = MilestoneStatus::Disputed;
        m.disputed_at = now;
        a.milestones.set(index, m);
        save(&env, &a);
        events::Disputed { id, index, by: caller }.publish(&env);
        Ok(())
    }

    /// Review window passed in silence: the freelancer takes the payment.
    pub fn claim_on_silence(env: Env, id: u32, index: u32) -> Result<(), Error> {
        let (a, m) = load_open(&env, id, index)?;
        a.freelancer.require_auth();
        expect(&m, MilestoneStatus::Submitted)?;
        if env.ledger().timestamp() < m.submitted_at + m.review_window {
            return Err(Error::TooEarly);
        }
        let amount = m.amount;
        close(&env, a, index, m, amount);
        Ok(())
    }

    /// Nothing was delivered by the deadline: the client takes it back.
    pub fn refund(env: Env, id: u32, index: u32) -> Result<(), Error> {
        let (a, m) = load_open(&env, id, index)?;
        a.client.require_auth();
        expect(&m, MilestoneStatus::Pending)?;
        if env.ledger().timestamp() < m.deadline {
            return Err(Error::TooEarly);
        }
        close(&env, a, index, m, 0);
        Ok(())
    }

    /// Arbiter splits a disputed milestone inside the arbiter window.
    pub fn resolve(env: Env, id: u32, index: u32, to_freelancer: i128) -> Result<(), Error> {
        let (a, m) = load_open(&env, id, index)?;
        a.arbiter.require_auth();
        expect(&m, MilestoneStatus::Disputed)?;
        if env.ledger().timestamp() >= m.disputed_at + Self::arbiter_window(env.clone()) {
            return Err(Error::TooLate);
        }
        if to_freelancer < 0 || to_freelancer > m.amount {
            return Err(Error::BadSplit);
        }
        close(&env, a, index, m, to_freelancer);
        Ok(())
    }

    /// Settle without the arbiter: closes once both sides name the same split.
    pub fn agree_split(
        env: Env,
        caller: Address,
        id: u32,
        index: u32,
        to_freelancer: i128,
    ) -> Result<(), Error> {
        caller.require_auth();
        let (mut a, mut m) = load_open(&env, id, index)?;
        expect_party(&a, &caller)?;
        expect(&m, MilestoneStatus::Disputed)?;
        if to_freelancer < 0 || to_freelancer > m.amount {
            return Err(Error::BadSplit);
        }
        let other_side_offered = matches!(&m.split_by, Some(by) if *by != caller);
        if other_side_offered && m.split_amount == to_freelancer {
            close(&env, a, index, m, to_freelancer);
            return Ok(());
        }
        m.split_by = Some(caller.clone());
        m.split_amount = to_freelancer;
        a.milestones.set(index, m);
        save(&env, &a);
        events::SplitOffered { id, index, by: caller, to_freelancer }.publish(&env);
        Ok(())
    }

    /// Arbiter went silent too: either party ends it with an even split.
    pub fn expire_dispute(env: Env, caller: Address, id: u32, index: u32) -> Result<(), Error> {
        caller.require_auth();
        let (a, m) = load_open(&env, id, index)?;
        expect_party(&a, &caller)?;
        expect(&m, MilestoneStatus::Disputed)?;
        if env.ledger().timestamp() < m.disputed_at + Self::arbiter_window(env.clone()) {
            return Err(Error::TooEarly);
        }
        // An odd base unit goes to the client.
        let half = m.amount / 2;
        close(&env, a, index, m, half);
        Ok(())
    }

    /// Collect money that could not be delivered earlier.
    pub fn withdraw(env: Env, who: Address) -> Result<i128, Error> {
        who.require_auth();
        let amount = Self::owed(env.clone(), who.clone());
        if amount == 0 {
            return Err(Error::NothingOwed);
        }
        env.storage().persistent().remove(&DataKey::Owed(who.clone()));
        token_client(&env).transfer(&env.current_contract_address(), &who, &amount);
        Ok(amount)
    }

    pub fn get(env: Env, id: u32) -> Result<Agreement, Error> {
        load(&env, id)
    }

    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::Count).unwrap_or(0)
    }

    pub fn owed(env: Env, who: Address) -> i128 {
        env.storage().persistent().get(&DataKey::Owed(who)).unwrap_or(0)
    }

    pub fn token(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Token).unwrap()
    }

    pub fn arbiter_window(env: Env) -> u64 {
        env.storage().instance().get(&DataKey::ArbiterWindow).unwrap()
    }
}

fn check_milestone(m: &MilestoneInput, now: u64) -> Result<(), Error> {
    if m.amount <= 0 || m.amount > MAX_AMOUNT {
        return Err(Error::BadAmount);
    }
    if m.deadline <= now || m.deadline > now + MAX_DEADLINE_AHEAD {
        return Err(Error::BadDeadline);
    }
    if !(MIN_WINDOW..=MAX_WINDOW).contains(&m.review_window) {
        return Err(Error::BadReviewWindow);
    }
    Ok(())
}

fn expect(m: &Milestone, status: MilestoneStatus) -> Result<(), Error> {
    if m.status == status { Ok(()) } else { Err(Error::WrongStatus) }
}

fn expect_party(a: &Agreement, who: &Address) -> Result<(), Error> {
    if *who == a.freelancer || *who == a.client { Ok(()) } else { Err(Error::NotAParty) }
}

fn load(env: &Env, id: u32) -> Result<Agreement, Error> {
    env.storage().persistent().get(&DataKey::Agreement(id)).ok_or(Error::AgreementNotFound)
}

fn load_open(env: &Env, id: u32, index: u32) -> Result<(Agreement, Milestone), Error> {
    let a = load(env, id)?;
    if a.status != AgreementStatus::Funded {
        return Err(Error::NotFunded);
    }
    let m = a.milestones.get(index).ok_or(Error::MilestoneNotFound)?;
    Ok((a, m))
}

fn save(env: &Env, a: &Agreement) {
    let key = DataKey::Agreement(a.id);
    env.storage().persistent().set(&key, a);
    keep_alive(env, &key);
}

// Roll expiry forward for the entry and the contract. Longer would cost callers more rent.
fn keep_alive(env: &Env, key: &DataKey) {
    env.storage().persistent().extend_ttl(key, KEEP_LEDGERS / 2, KEEP_LEDGERS);
    env.storage().instance().extend_ttl(KEEP_LEDGERS / 2, KEEP_LEDGERS);
}

// The only way a milestone ends. State is written before any money moves.
fn close(env: &Env, mut a: Agreement, index: u32, mut m: Milestone, to_freelancer: i128) {
    let to_client = m.amount - to_freelancer;
    m.status = if to_freelancer > 0 { MilestoneStatus::Released } else { MilestoneStatus::Refunded };
    m.paid = to_freelancer;
    m.closed_at = env.ledger().timestamp();
    a.milestones.set(index, m);
    save(env, &a);
    pay(env, &a.freelancer, to_freelancer);
    pay(env, &a.client, to_client);
    events::Closed { id: a.id, index, to_freelancer, to_client }.publish(env);
}

// A failed transfer is held for that person, so it cannot block the other side.
fn pay(env: &Env, to: &Address, amount: i128) {
    if amount == 0 {
        return;
    }
    let sent = token_client(env).try_transfer(&env.current_contract_address(), to, &amount);
    if !matches!(sent, Ok(Ok(()))) {
        let key = DataKey::Owed(to.clone());
        let held: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        env.storage().persistent().set(&key, &(held + amount));
        keep_alive(env, &key);
        events::Held { who: to.clone(), amount }.publish(env);
    }
}

fn token_client(env: &Env) -> token::TokenClient<'_> {
    token::TokenClient::new(env, &Escrow::token(env.clone()))
}
