use soroban_sdk::{contracterror, contracttype, Address, BytesN, Vec};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    AgreementNotFound = 1,
    MilestoneNotFound = 2,
    PartiesNotDistinct = 3,
    BadMilestoneCount = 4,
    BadAmount = 5,
    BadDeadline = 6,
    BadReviewWindow = 7,
    NotDraft = 9,
    NotFunded = 10,
    WrongStatus = 11,
    TooEarly = 12,
    TooLate = 13,
    BadSplit = 14,
    NotAParty = 15,
    NothingOwed = 16,
    BadArbiterWindow = 17,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum AgreementStatus {
    Draft = 0,
    Funded = 1,
    Cancelled = 2,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum MilestoneStatus {
    Pending = 0,
    Submitted = 1,
    Disputed = 2,
    Released = 3,
    Refunded = 4,
}

/// What the freelancer proposes for one milestone.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MilestoneInput {
    /// SHA-256 of the off-chain title and description.
    pub brief: BytesN<32>,
    pub amount: i128,
    pub deadline: u64,
    pub review_window: u64,
}

/// One milestone as stored. Timestamps are 0 until the event happens.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Milestone {
    pub brief: BytesN<32>,
    pub amount: i128,
    pub deadline: u64,
    pub review_window: u64,
    pub status: MilestoneStatus,
    pub submitted_at: u64,
    pub disputed_at: u64,
    pub closed_at: u64,
    /// Share that went to the freelancer; the rest went to the client.
    pub paid: i128,
    pub deliverable: Option<BytesN<32>>,
    /// Latest split proposed during a dispute, and who proposed it.
    pub split_by: Option<Address>,
    pub split_amount: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Agreement {
    pub id: u32,
    pub freelancer: Address,
    pub client: Address,
    pub arbiter: Address,
    pub status: AgreementStatus,
    pub total: i128,
    pub terms_hash: BytesN<32>,
    pub milestones: Vec<Milestone>,
}

/// The exact content that `terms_hash` commits to.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Terms {
    pub freelancer: Address,
    pub client: Address,
    pub arbiter: Address,
    pub milestones: Vec<MilestoneInput>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Token,
    ArbiterWindow,
    Count,
    Agreement(u32),
    Owed(Address),
}
