use soroban_sdk::{contractevent, Address, BytesN};

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Created {
    #[topic]
    pub id: u32,
    pub freelancer: Address,
    pub client: Address,
    pub total: i128,
    pub terms_hash: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Funded {
    #[topic]
    pub id: u32,
    pub total: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Cancelled {
    #[topic]
    pub id: u32,
    pub by: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Submitted {
    #[topic]
    pub id: u32,
    #[topic]
    pub index: u32,
    pub deliverable: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Disputed {
    #[topic]
    pub id: u32,
    #[topic]
    pub index: u32,
    pub by: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SplitOffered {
    #[topic]
    pub id: u32,
    #[topic]
    pub index: u32,
    pub by: Address,
    pub to_freelancer: i128,
}

/// Emitted once per milestone when it closes, whatever the route.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Closed {
    #[topic]
    pub id: u32,
    #[topic]
    pub index: u32,
    pub to_freelancer: i128,
    pub to_client: i128,
}

/// A transfer failed, so the amount is held for `who` to withdraw.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Held {
    #[topic]
    pub who: Address,
    pub amount: i128,
}
