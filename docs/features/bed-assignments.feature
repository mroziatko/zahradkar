Feature: Assign gardeners to beds
  Admins assign gardeners to published beds; an admin can be a gardener too. See ADR-0015.

  Background:
    Given "admin@hriadka.local" is signed in as admin
    And the published map has bed "B1"

  Scenario: Assign in the editor's bed panel
    When the admin selects bed "B1" in the map editor and assigns "eva@example.com"
    Then "eva@example.com" is listed in the bed panel of "B1"
    And bed "B1" is listed on the People page in the row of "eva@example.com"

  Scenario: Several gardeners on one bed
    Given "eva@example.com" is assigned to "B1"
    When the admin assigns "adam@example.com" to "B1"
    Then both are assigned to "B1"

  Scenario: Assign on the People page
    When the admin picks bed "B1" in the row of "eva@example.com" and presses "Assign"
    Then "eva@example.com" is assigned to "B1"

  Scenario: An admin can be a gardener
    When the admin assigns themselves to "B1"
    Then the admin is assigned to "B1"

  Scenario: Assigning twice changes nothing
    Given "eva@example.com" is assigned to "B1"
    When the admin assigns "eva@example.com" to "B1" again
    Then she is assigned once

  Scenario: Remove from a bed
    Given "eva@example.com" is assigned to "B1"
    When the admin removes her from "B1"
    Then she is no longer assigned to "B1"
    And bed "B1" still exists with its field book (ADR-0009)

  Scenario: A bed that was only drawn can't be assigned
    Given the draft has a bed that is not published
    When the admin selects it in the editor
    Then the panel asks to publish the map first

  Scenario: Gardeners can't manage assignments
    Given "eva@example.com" is signed in as gardener
    When she calls "/api/assignments"
    Then she is refused
