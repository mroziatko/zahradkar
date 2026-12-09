Feature: Admin manages people
  Admins invite people and set their roles. See ADR-0005.

  Background:
    Given "admin@hriadka.local" is signed in as admin

  Scenario: Invite a gardener
    When the admin adds "eva@example.com" with role "Gardener" on the People page
    Then "eva@example.com" is listed with status "invited"
    And "eva@example.com" can sign in

  Scenario: Invite twice
    Given "eva@example.com" is already listed
    When the admin adds "eva@example.com" again
    Then "eva@example.com" is listed once

  Scenario: Invalid e-mail is ignored
    When the admin adds "not-an-email"
    Then nobody new is listed

  Scenario: Make someone an admin
    Given "eva@example.com" is a gardener
    When the admin changes her role to "Admin"
    Then "eva@example.com" can open the People page

  Scenario: An admin can't change their own role
    When the admin opens the People page
    Then their own row shows the role as text, without a role selector

  Scenario: Gardeners can't manage people
    Given "eva@example.com" is signed in as gardener
    When she opens "/admin/people"
    Then she is redirected to the home page
