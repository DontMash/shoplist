# Shoplist Context

Shoplist coordinates shared, invite-only shopping lists that people can join from an invite link without an account.

## Language

**List session**:
The period in which one device participates in one shopping list, from joining until leaving or losing access. It includes the participant's current view of the list and the ability to exchange list changes.
_Avoid_: client session, socket connection

**Participant**:
A person represented in a list by a stable device identity and a mutable display name. A participant can join an invite-only list without an account.
_Avoid_: user, account

**Item editor**:
The participant whose accepted mutation is most recent for an item. Creating an item establishes its creator as its first editor; an item without a resolvable editor has no attribution badge.
_Avoid_: item owner, author

**List membership**:
A participant's ongoing participation in a list, from a successful join until explicitly leaving or losing access. It is distinct from a list session, which may end and reconnect without changing membership.
_Avoid_: presence, connection

**Manual item order**:
The shared order of list items chosen by participants through explicit reordering. It is distinct from a list session's display sort preference.
_Avoid_: visual order, array order

**Display sort preference**:
A list session's local choice for deriving visible item order, including created-time, name, manual-order, and collected-grouping choices. It does not itself change shared list state.
_Avoid_: item order, list order

**List revision**:
The ordered version of a list's accepted state, advanced by each committed mutation that changes that state. It is distinct from an event-stream cursor, which only tracks delivery progress.
_Avoid_: event ID, notification history

**Operation ID**:
The identity of one participant-requested list mutation, retained when delivery is retried so the same mutation is not applied twice.
_Avoid_: request ID, message ID

**List mutation**:
One participant-requested attempt to change accepted list state, identified by an Operation ID. It may be accepted and advance the list revision or rejected without changing accepted state.
_Avoid_: list operation, command

**List activity notification**:
A brief push alert about an accepted list mutation or a participant joining, intended to bring an unavailable participant back to the list rather than serve as a history of changes.
_Avoid_: audit log, activity history

**Push destination**:
A browser installation explicitly authorized by a participant to receive list activity notifications for a list.
_Avoid_: user account, device account
