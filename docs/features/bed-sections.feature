Feature: Split a bed into sections (mobile)
  A gardener splits a bed into free-form sections with a split line, a pen shape or a circle, and edits their points.
  Every section shows its area. Co-gardeners and the admin may edit; other gardeners may not. See ADR-0009 and ADR-0019.

  Background:
    Given the published map has bed "S1" of 2 m x 2 m
    And gardener "eva" tends bed "S1"

  Scenario: A new bed is one section
    When Eva opens bed "S1"
    Then it lists "Section A" with the whole area of 4.0 m²

  Scenario: A split line cuts a section in two
    When Eva opens the split editor of "S1"
    And she drags a line through the middle of section A
    Then there are sections A and B whose areas add up to the bed's area

  Scenario: A pen shape or a circle adds a section
    When Eva draws a circle inside the bed
    Then a new section with the area of that circle is added

  Scenario: Editing points recalculates the area
    When Eva moves a point of a section
    Then the area of that section changes

  Scenario: Sections must lie on the bed
    When a section, or a circle of it, would reach outside the bed
    Then the change is refused with a message

  Scenario: Done saves the sections
    When Eva taps "Done"
    Then the bed screen lists all sections with their areas

  Scenario: Only the bed's gardeners and the admin may edit
    Given gardener "jan" does not tend bed "S1"
    Then Jan gets "not found" for the split editor and the sections API of "S1"
    And the admin may edit every bed

  Scenario: Redrawing the bed starts its sections over
    When the admin publishes a map where bed "S1" has another shape
    Then the sections of "S1" are removed and the bed is one section again

  Scenario: Section ids never collide between beds
    Given bed "S2" already has a section with the same id
    When Eva saves her sections of "S1"
    Then the save works and "S2" is unchanged
