// Ledger Glass — Disclosure Log
//
// A minimal, append-only on-chain log. Every time an owner mints a scoped
// viewing key, this contract emits a `ScopeMinted` event containing ONLY
// metadata: who authorized the disclosure, the scope window, when, and a hash
// of the (encrypted) payload. No private transaction content is ever written
// on-chain.
//
// Anyone can read these events; only the `owner` may record a disclosure for
// their own address, so the log is tamper-evident about *who* authorized what.

#[starknet::contract]
mod DisclosureLog {
    use starknet::get_caller_address;
    use starknet::get_block_timestamp;

    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        ScopeMinted: ScopeMinted,
    }

    #[derive(Drop, starknet::Event)]
    struct ScopeMinted {
        owner: ContractAddress,
        scope_start: u64,
        scope_end: u64,
        payload_hash: felt252,
        timestamp: u64,
    }

    #[storage]
    struct Storage {}

    #[constructor]
    fn constructor(ref self: ContractState) {}

    #[external(v0)]
    fn mint_scope(
        ref self: ContractState,
        owner: ContractAddress,
        scope_start: u64,
        scope_end: u64,
        payload_hash: felt252,
    ) {
        // Only the owner can log a disclosure for their own address.
        assert(owner == get_caller_address(), 'LG: not owner');
        assert(scope_end > scope_start, 'LG: bad window');

        self.emit(ScopeMinted {
            owner,
            scope_start,
            scope_end,
            payload_hash,
            timestamp: get_block_timestamp(),
        });
    }
}
