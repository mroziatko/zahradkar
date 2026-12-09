Feature: Field book
  Every bed has a field book: a timeline of planting, care, harvest and pest entries with an optional photo and
  section. Only the bed's gardeners and the admin see it. See ADR-0007, ADR-0009 and ADR-0021.

  Background:
    Given bed "F1" with sections "A" and "B"
    And gardeners "eva" and "ida" tend bed "F1", gardener "jan" does not

  Scenario: Add an entry and read the timeline
    When Eva adds a care entry "Compost" with a note, for section "A"
    Then the field book of "F1" lists it newest first with its type, section and Eva's name as author

  Scenario: Filter by type and section
    Given entries of several types and sections
    When Ida opens the field book filtered by type "care" or by section "B"
    Then only matching entries are listed

  Scenario: A photo can be attached
    When Eva adds an entry with her own uploaded photo
    Then the photo is shown on the entry
    And Ida and the admin can open it, Jan gets "not found"

  Scenario: A planting entry confirms a plan
    Given a planned planting for this season
    When Eva adds a planting entry that confirms it
    Then the planting is planted

  Scenario: Only sensible entries are accepted
    When Eva adds an entry with an unknown type, an empty title, an unknown section, or somebody else's photo
    Then it is refused

  Scenario: Only the bed's gardeners and the admin may read or write
    Then Jan gets "not found" for the field book of "F1", page and API

  Scenario: A photo not yet in a field book is private to its uploader and the admin
    When Eva uploads a photo and attaches it to no entry
    Then Eva and the admin can open it, Ida gets "not found"
    And attaching the same photo twice at once succeeds only once

  Scenario: The admin may write entries
    When the admin adds a harvest entry to "F1"
    Then it appears in the timeline

  Scenario: After unassigning, the old gardener loses access and the new one sees no names
    Given Eva wrote entries and is unassigned from "F1", then Jan is assigned
    Then Eva gets "not found" for the field book and its photos
    And Jan sees Eva's entries and photos, with the author shown as "former gardener"

  Scenario: A deleted gardener is shown as "former gardener"
    Given Eva wrote an entry and her account is deleted
    Then the entry stays and its author is shown as "former gardener"
