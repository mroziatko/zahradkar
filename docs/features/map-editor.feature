Feature: Admin map editor
  The admin draws the garden on a desktop screen at /admin/map: shapes in metres, bed properties, undo/redo,
  autosaved draft, publish, and an optional photo underlay to trace. See ADR-0008, ADR-0011 and ADR-0014.

  Background:
    Given "admin@hriadka.local" is signed in as admin

  Scenario: Only admins open the editor
    When "eva@example.com" signed in as gardener opens the editor
    Then she is sent to the home page
    And someone who is not signed in is sent to the sign-in page

  Scenario Outline: Drawing objects
    Given the editor is open
    When the admin picks the <tool> tool and draws a <what>
    Then a <type> appears on the map and is selected
    Examples:
      | tool      | what                       | type          |
      | polygon   | shape by clicking points   | bed           |
      | rectangle | box by clicking two corners| bed           |
      | circle    | circle by centre and edge  | bed           |
      | point     | tree                       | tree          |
      | line      | path by clicking points    | path          |

  Scenario: Beds get a number, a kind and a measured area
    Given the admin drew a rectangle bed 1.5 × 4 m
    Then the bed is numbered "B1" and is a raised bed
    And the properties show an area of 6 m² and a perimeter of 11 m
    When the admin renames it "a3" and makes it a flower bed
    Then the bed is "A3" and a flower bed

  Scenario: Editing points and edge lengths
    Given a polygon is selected
    When the admin drags a corner
    Or types "2,5" for edge a
    Or adds a point on an edge or removes the selected point
    Then the polygon changes and edge a measures 2.5 m
    And a polygon never has fewer than 3 points, a line never fewer than 2

  Scenario: Undo and redo
    Given the admin drew a bed and dragged one of its corners
    When the admin presses Undo
    Then the corner is back where it was
    When the admin presses Redo
    Then the corner is moved again
    And a whole drag counts as one step

  Scenario: The draft is saved automatically
    When the admin changes the map
    Then the draft is saved within a second and the status says "saved"
    And a draft with problems (for example two beds with the same number) is not saved and the problem is shown

  Scenario: Another admin saved meanwhile
    Given the editor was loaded before another admin saved
    When the editor saves
    Then it is told about the conflict and offers to reload

  Scenario: Publishing
    Given the draft has beds "B1" and "B2"
    When the admin presses "Publish map"
    Then the draft is saved first and then published
    And gardeners see the new map

  Scenario: Tracing a photo
    When the admin uploads a JPEG, PNG or WebP as the underlay
    Then it is shown under the map with a chosen width in metres, position and opacity
    And it is saved with the draft, and can be removed
