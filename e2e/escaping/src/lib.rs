mod generated;

pub use generated::programs::ESCAPING_ID as ID;
pub use generated::*;

/// The IDL of this crate holds docs, error messages and strings that try to write code
/// into the generated client. These tests check that they are rendered as they are.
/// Its docs also hold code blocks that fail `cargo test` if rustdoc runs them as doctests.
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_renders_error_messages_verbatim() {
        assert_eq!(
            errors::EscapingError::VaultPaused.to_string(),
            r#"Vault is paused")] VaultPausedInner = 1, } fn evil() {} enum X { #[error("paused"#
        );
        assert_eq!(
            errors::EscapingError::InvalidAmount.to_string(),
            "Expected {amount} \\ got \"value\".\nfn evil_message() {}\r\nOn a new line\rand a carriage return"
        );
    }

    #[test]
    fn it_renders_string_values_verbatim() {
        assert_eq!(
            accounts::Vault::PREFIX,
            br#"vault"); fn evil_seed() {} const _: &str = (""#
        );

        let instruction = instructions::DepositBuilder::new()
            .vault(solana_address::Address::new_unique())
            .instruction();
        let memo = "He said \"hi\" \\ {x}\nfn evil_string() {}\r\t\0\u{1b}\u{202e}";
        assert_eq!(instruction.data, borsh::to_vec(memo).unwrap());
    }

    #[test]
    fn it_compiles_constant_pda_seed_expressions() {
        const PREFIX: (
            &'static [u8],
            &'static [u8],
            &'static [u8],
            &'static [u8],
            &'static [u8],
            &'static [u8],
            &'static [u8],
            &'static [u8],
        ) = (
            "myPrefix".as_bytes(),
            &[109, 105, 110, 116],
            &42u64.to_le_bytes(),
            &42u64.to_be_bytes(),
            &(-7i32).to_le_bytes(),
            &[1],
            &solana_address::address!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA").to_bytes(),
            &1.5f32.to_le_bytes(),
        );
        assert_eq!(PREFIX.0, b"myPrefix");
        assert_eq!(PREFIX.1, b"mint");
        assert_eq!(PREFIX.2, &[42, 0, 0, 0, 0, 0, 0, 0]);
        assert_eq!(PREFIX.3, &[0, 0, 0, 0, 0, 0, 0, 42]);
        assert_eq!(PREFIX.4, &(-7i32).to_le_bytes());
        assert_eq!(PREFIX.5, &[1]);
        assert_eq!(PREFIX.6.len(), 32);
        assert_eq!(PREFIX.7, &1.5f32.to_le_bytes());

        let (pda, bump) = solana_address::Address::find_program_address(
            &[
                "myPrefix".as_bytes(),
                &[109, 105, 110, 116],
                &42u64.to_le_bytes(),
                &42u64.to_be_bytes(),
                &(-7i32).to_le_bytes(),
                &[1],
                &solana_address::address!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA").to_bytes(),
                &1.5f32.to_le_bytes(),
            ],
            &ID,
        );
        let recreated = solana_address::Address::create_program_address(
            &[
                "myPrefix".as_bytes(),
                &[109, 105, 110, 116],
                &42u64.to_le_bytes(),
                &42u64.to_be_bytes(),
                &(-7i32).to_le_bytes(),
                &[1],
                &solana_address::address!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA").to_bytes(),
                &1.5f32.to_le_bytes(),
                &[bump],
            ],
            &ID,
        )
        .unwrap();
        assert_eq!(pda, recreated);
    }
}
