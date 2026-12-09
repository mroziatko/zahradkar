Feature: Mobile navigation
  A signed-in user gets one dark five-tab bar on every page. See ADR-0026.

  Scenario: Tab bar for signed-in users
    Given a signed-in gardener
    When they open any page except the map editor
    Then a bar with the tabs Map, Bed, Plants, Board and Tasks is shown, the current tab marked
    And the bar is not shown on the sign-in page

  Scenario: Bed tab opens the gardener's bed
    Given a gardener with an assigned bed
    When they open the Bed tab
    Then they land on their bed screen, which links the field book

  Scenario: Bed tab without a bed
    Given a gardener with no bed
    When they open the Bed tab
    Then a notice asks them to contact the admin

  Scenario: Tabs without a feature yet
    When a gardener opens Board or Tasks
    Then a "coming soon" page is shown inside the same bar
