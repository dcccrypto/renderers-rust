import { CODAMA_ERROR__RENDERERS__UNSUPPORTED_NODE, isCodamaError } from '@codama/errors';
import { getFromRenderMap } from '@codama/fragments';
import {
    accountNode,
    booleanTypeNode,
    booleanValueNode,
    bytesTypeNode,
    constantPdaSeedNode,
    constantPdaSeedNodeFromBytes,
    constantPdaSeedNodeFromString,
    fieldDiscriminatorNode,
    fixedSizeTransformNode,
    integerTypeNode,
    integerValueNode,
    pdaLinkNode,
    pdaNode,
    programNode,
    publicKeyTypeNode,
    publicKeyValueNode,
    sizePrefixTransformNode,
    stringTypeNode,
    stringValueNode,
    structTypeNode,
    structValueNode,
    variablePdaSeedNode,
} from '@codama/nodes';
import { visit } from '@codama/visitors-core';
import { expect, test } from 'vitest';

import { getRenderMapVisitor } from '../src';
import { codeContains, codeDoesNotContains } from './_setup';

test('it renders a byte array seed used on an account', () => {
    // Given the following program with 1 account and 1 pda with a byte array as seeds.
    const node = programNode({
        accounts: [
            accountNode({
                identifier: 'testAccount',
                pda: pdaLinkNode('testPda'),
            }),
        ],
        identifier: 'splToken',
        pdas: [
            // Byte array seeds.
            pdaNode({
                identifier: 'testPda',
                seeds: [
                    variablePdaSeedNode('byteArraySeed', bytesTypeNode({ transforms: [fixedSizeTransformNode(32)] })),
                ],
            }),
        ],
        publicKey: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    });

    // When we render it.
    const renderMap = visit(node, getRenderMapVisitor());

    // Then we expect the following identifier and reference to the byte array
    // as a parameters to be rendered.
    codeContains(getFromRenderMap(renderMap, 'accounts/test_account.rs').content, [
        `byte_array_seed: [u8; 32],`,
        `&byte_array_seed,`,
    ]);
});

test('it renders a numeric seed as little-endian bytes', () => {
    // Given the following program with 1 account and 1 pda with a numeric seed.
    const node = programNode({
        accounts: [
            accountNode({
                identifier: 'testAccount',
                pda: pdaLinkNode('testPda'),
            }),
        ],
        identifier: 'splToken',
        pdas: [
            // Numeric (u64) seed.
            pdaNode({
                identifier: 'testPda',
                seeds: [variablePdaSeedNode('nonce', integerTypeNode('u64'))],
            }),
        ],
        publicKey: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    });

    // When we render it.
    const renderMap = visit(node, getRenderMapVisitor());

    // Then the seed is encoded via its little-endian bytes, matching how the
    // program derives the address, not via its decimal string.
    codeContains(getFromRenderMap(renderMap, 'accounts/test_account.rs').content, [
        `nonce: u64,`,
        `&nonce.to_le_bytes(),`,
    ]);
    codeDoesNotContains(getFromRenderMap(renderMap, 'accounts/test_account.rs').content, [
        `nonce.to_string().as_ref(),`,
    ]);
});

test('it renders an empty array of seeds for seedless PDAs', () => {
    // Given the following program with 1 account and 1 pda with empty seeds.
    const node = programNode({
        accounts: [
            accountNode({
                discriminators: [],
                identifier: 'testAccount',
                pda: pdaLinkNode('testPda'),
            }),
        ],
        identifier: 'splToken',
        pdas: [
            // Empty array seeds.
            pdaNode({ identifier: 'testPda', seeds: [] }),
        ],
        publicKey: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    });

    // When we render it.
    const renderMap = visit(node, getRenderMapVisitor());

    // Then we expect the following identifier and reference to the byte array
    // as a parameters to be rendered.
    codeContains(getFromRenderMap(renderMap, 'accounts/test_account.rs').content, [/pub fn find_pda\(/, /&\[\s*\]/]);
});

test('it renders constant PDA seeds as prefix consts', () => {
    // Given the following PDA node attached to an account.
    const node = programNode({
        accounts: [accountNode({ discriminators: [], identifier: 'testAccount', pda: pdaLinkNode('testPda') })],
        identifier: 'myProgram',
        pdas: [
            pdaNode({
                identifier: 'testPda',
                seeds: [
                    constantPdaSeedNodeFromString('utf8', 'myPrefix'),
                    variablePdaSeedNode('myAccount', publicKeyTypeNode()),
                    constantPdaSeedNode(integerTypeNode('u64'), integerValueNode('42')),
                ],
            }),
        ],
        publicKey: '1111',
    });

    // When we render it.
    const renderMap = visit(node, getRenderMapVisitor());

    // Then we expect the following const helpers for constant seeds.
    const content = getFromRenderMap(renderMap, 'accounts/test_account.rs').content;
    codeContains(content, [
        '///   0. `TestAccount::PREFIX.0`',
        '///   1. my_account (`Address`)',
        '///   2. `TestAccount::PREFIX.1`',
        /pub const PREFIX: \(\s*&'static \[u8\],\s*&'static \[u8\],\s*\) = \(\s*"myPrefix"\.as_bytes\(\),\s*&42u64\.to_le_bytes\(\),\s*\)/,
        '&42u64.to_le_bytes(),',
    ]);
    codeDoesNotContains(content, '42.as_bytes()');
});

test('it renders bytes, integer, boolean, public key and encoded string constant PDA seeds as valid byte slices', () => {
    // Given an account whose PDA uses non-UTF-8 constant seed types.
    const node = programNode({
        accounts: [accountNode({ discriminators: [], identifier: 'testAccount', pda: pdaLinkNode('testPda') })],
        identifier: 'myProgram',
        pdas: [
            pdaNode({
                identifier: 'testPda',
                seeds: [
                    constantPdaSeedNodeFromBytes('utf8', 'mint'),
                    constantPdaSeedNode(integerTypeNode('u64', { endian: 'be' }), integerValueNode('42')),
                    constantPdaSeedNode(integerTypeNode('i32'), integerValueNode('-7')),
                    constantPdaSeedNode(booleanTypeNode(), booleanValueNode(true)),
                    constantPdaSeedNode(
                        publicKeyTypeNode(),
                        publicKeyValueNode('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
                    ),
                    constantPdaSeedNodeFromString('base16', 'deadbeef'),
                ],
            }),
        ],
        publicKey: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    });

    // When we render it.
    const renderMap = visit(node, getRenderMapVisitor());

    // Then each constant seed renders as a valid Rust byte slice expression rather than calling `.as_bytes()`.
    const content = getFromRenderMap(renderMap, 'accounts/test_account.rs').content;
    codeContains(content, [
        '&[109, 105, 110, 116],',
        '&42u64.to_be_bytes(),',
        '&(-7i32).to_le_bytes(),',
        '&[1],',
        '&solana_address::address!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA").to_bytes(),',
        '&[222, 173, 190, 239],',
    ]);
    codeDoesNotContains(content, [
        '[109, 105, 110, 116].as_bytes()',
        '42.as_bytes()',
        '-7.as_bytes()',
        'true.as_bytes()',
        '"deadbeef".as_bytes()',
    ]);
});

test('it rejects unsupported constant PDA seed types', () => {
    const node = programNode({
        accounts: [accountNode({ discriminators: [], identifier: 'testAccount', pda: pdaLinkNode('testPda') })],
        identifier: 'myProgram',
        pdas: [
            pdaNode({
                identifier: 'testPda',
                seeds: [constantPdaSeedNode(structTypeNode([]), structValueNode([]))],
            }),
        ],
        publicKey: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    });

    let caught: unknown;
    try {
        visit(node, getRenderMapVisitor());
    } catch (error) {
        caught = error;
    }
    expect(isCodamaError(caught, CODAMA_ERROR__RENDERERS__UNSUPPORTED_NODE)).toBe(true);
});

test('it rejects out-of-range integer constant PDA seeds and transformed constant PDA seeds', () => {
    const cases = [
        constantPdaSeedNode(integerTypeNode('u8'), integerValueNode('256')),
        constantPdaSeedNode(integerTypeNode('u8'), integerValueNode('-1')),
        constantPdaSeedNode(
            stringTypeNode('utf8', { transforms: [sizePrefixTransformNode(integerTypeNode('u32'))] }),
            stringValueNode('prefixed'),
        ),
    ];

    for (const seed of cases) {
        const node = programNode({
            accounts: [accountNode({ discriminators: [], identifier: 'testAccount', pda: pdaLinkNode('testPda') })],
            identifier: 'myProgram',
            pdas: [pdaNode({ identifier: 'testPda', seeds: [seed] })],
            publicKey: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
        });

        let caught: unknown;
        try {
            visit(node, getRenderMapVisitor());
        } catch (error) {
            caught = error;
        }
        expect(isCodamaError(caught, CODAMA_ERROR__RENDERERS__UNSUPPORTED_NODE)).toBe(true);
    }
});

test('it renders anchor traits impl', () => {
    // Given the following account.
    const node = programNode({
        accounts: [
            accountNode({
                discriminators: [fieldDiscriminatorNode('discriminator')],
                identifier: 'testAccount',
                pda: pdaLinkNode('testPda'),
            }),
        ],
        identifier: 'myProgram',
        publicKey: '1111',
    });

    // When we render it.
    const renderMap = visit(node, getRenderMapVisitor());

    // Then we expect the following Anchor traits impl.
    codeContains(getFromRenderMap(renderMap, 'accounts/test_account.rs').content, [
        '#[cfg(feature = "anchor")]',
        'impl anchor_lang::AccountDeserialize for TestAccount',
        'impl anchor_lang::AccountSerialize for TestAccount {}',
        'impl anchor_lang::Owner for TestAccount',
    ]);
});

test('it renders fetch functions', () => {
    // Given the following account.
    const node = programNode({
        accounts: [
            accountNode({
                discriminators: [fieldDiscriminatorNode('discriminator')],
                identifier: 'testAccount',
                pda: pdaLinkNode('testPda'),
            }),
        ],
        identifier: 'myProgram',
        publicKey: '1111',
    });

    // When we render it.
    const renderMap = visit(node, getRenderMapVisitor());

    // Then we expect the following fetch functions to be rendered.
    codeContains(getFromRenderMap(renderMap, 'accounts/test_account.rs').content, [
        'pub fn fetch_test_account',
        'pub fn fetch_maybe_test_account',
        'pub fn fetch_all_test_account',
        'pub fn fetch_all_maybe_test_account',
    ]);
});

test('it renders account without anchor traits', () => {
    // Given the following account.
    const node = programNode({
        accounts: [
            accountNode({
                discriminators: [fieldDiscriminatorNode('discriminator')],
                identifier: 'testAccount',
                pda: pdaLinkNode('testPda'),
            }),
        ],
        identifier: 'myProgram',
        publicKey: '1111',
    });

    // When we render it with anchor traits disabled.
    const renderMap = visit(node, getRenderMapVisitor({ anchorTraits: false }));

    // Then we do not expect Anchor traits.
    codeDoesNotContains(getFromRenderMap(renderMap, 'accounts/test_account.rs').content, [
        '#[cfg(feature = "anchor")]',
        '#[cfg(feature = "anchor-idl-build")]',
    ]);
});
