Feature: Plant database and companion table
  Admin-curated plants keyed by Latin name, with a pairwise good/bad/neutral table. See ADR-0018.

  Scenario: Seeded on first start
    Given a fresh database
    When the app starts
    Then the plant list and companion pairs from the starter list exist

  Scenario: Admin adds and edits a plant
    When the admin adds "Lactuca sativa" with SK and EN names and sowing and planting months
    Then it is listed with those names and months
    And adding the same Latin name again (any letter case) is refused

  Scenario: Admin sets a companion relation
    When the admin sets "good" between two plants and later sets "bad" for the same pair
    Then the pair is stored once, with relation "bad"

  Scenario: Deleting a plant removes its pairs
    When the admin deletes a plant
    Then no companion pair mentions it

  Scenario: Gardener browses and searches
    When a gardener opens "Plants" and searches "tomato"
    Then plants matching Latin, Slovak or English names are shown with months and good/bad companions

  Scenario: Gardener proposes a plant
    When a gardener proposes a plant
    Then only the gardener and admins see it, marked as waiting
    When the admin approves it
    Then every gardener sees it

  Scenario: Gardeners cannot manage plants
    When a gardener posts a create, update, approve or delete, or opens "/admin/plants"
    Then the request is refused or redirected

  Scenario: A rejected form shows an error instead of raw JSON
    Given a gardener proposes a plant whose Latin name already exists
    When the form is posted
    Then the gardener is redirected back to "/plants" with an error message
