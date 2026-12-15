Feature: Passwordless, invite-only sign-in
  Only people an admin added can sign in, with a link sent by e-mail.
  See ADR-0005.

  Background:
    Given the instance has ADMIN_EMAIL "admin@hriadka.local"

  Scenario: The first admin signs in
    Given nobody has signed in yet
    When "admin@hriadka.local" requests a sign-in link
    Then the sign-in page says "Check your inbox"
    And an e-mail with a sign-in link is sent to "admin@hriadka.local"
    When they open the link
    Then they are signed in
    And their role is "admin"

  Scenario: An invited gardener signs in
    Given an admin added "eva@example.com" as a gardener
    When "eva@example.com" requests a sign-in link and opens it
    Then they are signed in
    And their role is "gardener"

  Scenario: A stranger is refused
    When "stranger@example.com" requests a sign-in link
    Then no e-mail is sent
    And no account is created
    And the sign-in page says the e-mail is not known and to ask the admin

  Scenario: Google sign-in only when configured
    Given AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET are not set
    When someone opens the sign-in page
    Then there is no "Continue with Google" button

  Scenario: Signing out
    Given "eva@example.com" is signed in
    When she signs out
    Then she is on the sign-in page

  Scenario: Local test sign-in without e-mail
    Given DEV_LOGIN is "true" and AUTH_URL is "http://localhost:3000"
    When "admin@hriadka.local" uses the local test sign-in
    Then they are signed in without any e-mail
    And their role is "admin"

  Scenario: Test accounts for local testing
    Given DEV_LOGIN is "true" and AUTH_URL is "http://localhost:3000"
    Then the sign-in page offers buttons for "admin@hriadka.local", "gardener1@hriadka.local" and "gardener2@hriadka.local"
    When someone clicks "gardener1@hriadka.local"
    Then the account is created if missing
    And they are signed in with role "gardener"

  Scenario: Local test sign-in keeps the invite rule
    Given DEV_LOGIN is "true" and AUTH_URL is "http://localhost:3000"
    When "stranger@example.com" uses the local test sign-in
    Then they are not signed in
    And the sign-in page says the e-mail is not known and to ask the admin

  Scenario: No local test sign-in on a public address
    Given DEV_LOGIN is "true" and AUTH_URL is "https://hriadka.example.org"
    When someone opens the sign-in page
    Then there is no local test sign-in
