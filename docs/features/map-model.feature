Feature: Garden map document, draft and publishing
  The admin edits a draft map in metres; gardeners see only the published map. Publishing keeps the bed
  table in step with the map. See ADR-0008 and ADR-0013.

  Background:
    Given "admin@hriadka.local" is signed in as admin
    And "eva@example.com" is signed in as gardener

  Scenario: Save a draft and publish it
    When the admin saves a draft with the garden outline and beds "B1" and "B2"
    Then Eva can't read the draft
    When the admin publishes the map
    Then Eva sees the outline and beds "B1" and "B2"
    And beds "B1" and "B2" exist, each 6 m² for 1.5 × 4 m

  Scenario: Removing and renumbering beds keeps their history
    Given beds "B1" and "B2" are published
    When the admin removes "B2", renumbers "B1" to "B2" and publishes
    Then the former "B1" is active as "B2" with the same identity
    And the removed bed is inactive, not deleted

  Scenario: Two admins edit at once
    Given two admins opened the same draft
    When the first saves
    And the second saves the version they loaded
    Then the second save is refused as a conflict
    And the first admin's work is kept

  Scenario Outline: Invalid maps are refused
    When the admin saves a draft with <problem>
    Then the save is refused naming the problem

    Examples:
      | problem                                  |
      | two beds numbered "B9" and "b9"          |
      | two features with the same id            |
      | a path drawn as a polygon                |
      | a bed without a number                   |
      | a coordinate that is not a finite number |
      | two garden outlines                      |

  Scenario: Gardeners can't change the map
    When Eva tries to save a draft or publish
    Then she is refused

  Scenario: Setting the scale from a known edge
    Given the admin drew the outline with an edge 200 units long
    When the admin says that edge is 38.6 m
    Then every coordinate, radius, path width and the underlay are scaled by 38.6 / 200
    And that edge measures 38.6 m
