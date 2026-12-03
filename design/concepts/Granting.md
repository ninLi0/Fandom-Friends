# Granting

## Purpose

Let some users hold a role, so that work meant only for that role is kept to
the users who hold it.

## Principle

Nobody holds the role "moderator" at first, so confirming that Mika holds it is
refused. Mika is granted the role: confirming it now succeeds, and Mika is
listed among its holders. Granting it to her again is refused. After the role
is revoked from Mika, confirming it is refused again and she is no longer
listed. Forgetting Mika removes every role she holds, and forgetting a
user with no role changes nothing.

## Types

```types
external User
  The person who may hold a role.
external Role
  A named role that permits some work.
```

## State

```state
a set of Grants with
  a holder User
  a role Role
  unique holder and role
```

## Actions

```actions
grant (user: User, role: Role) : returns (user: User, role: Role)
  where user already holds role
  then
    refuses ROLE_ALREADY_HELD "The user already holds this role."
  where user does not hold role
  then
    add a grant of role to user
    returns user, role

revoke (user: User, role: Role) : returns (user: User, role: Role)
  where user does not hold role
  then
    refuses ROLE_NOT_HELD "The user does not hold this role."
  where user holds role
  then
    remove the grant of role to user
    returns user, role

forget (user: User) : returns (user: User)
  where true
  then
    remove every grant to user, if there is any
    returns user

confirm (user: User, role: Role) : returns (user: User, role: Role)
  where user does not hold role
  then
    refuses ROLE_REQUIRED "This needs a role the user does not hold."
  where user holds role
  then
    change nothing
    returns user, role
```

## Queries

```queries
_holds (user: User, role: Role) : one (held: Flag)
  answers whether user holds role
_holders (role: Role) : many (user: User)
  answers every user who holds role
  answers no rows when nobody holds it
  orders rows by user identity
```
