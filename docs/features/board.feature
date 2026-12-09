Feature: Board
  Gardeners and the admin share posts in three categories. This is the only place people are named, and only by
  a display name they choose themselves (ADR-0007, ADR-0027).

  Scenario: A display name is needed before writing
    Given a signed-in gardener without a display name
    When they open the board
    Then they are asked to choose a display name
    And posting or commenting is refused until they have saved one

  Scenario: Post in a category
    Given a gardener with a display name
    When they publish a post with the category "Exchange"
    Then every signed-in user sees it under its display name
    And filtering by "Exchange" shows it, filtering by "Operations" does not

  Scenario: Admin pins a post
    Given a post on the board
    When the admin pins it
    Then it is listed before newer unpinned posts
    And a gardener cannot pin posts

  Scenario: Comment on a post
    Given a post on the board
    When a gardener with a display name comments
    Then the comment appears under the post with that display name

  Scenario: Author account deleted
    Given a post written by a gardener whose account is then deleted
    Then the post stays and its author is shown as "former gardener"

  Scenario: Mobile and desktop
    Then the board uses the same single-column page inside the mobile tab bar and on desktop
