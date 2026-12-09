Feature: Notifications
  Gardeners choose what they are told about, how, and how far; admins edit texts and defaults. See ADR-0010 and ADR-0024.

  Background:
    Given beds "N1" and "N2" are 1 m apart, bed "N3" is 58 m away, and gardeners "ana", "bob", "cyril" tend them
    And the garden defaults are pest, task, pinned and digest by e-mail and push, with a pest radius of 5 m

  Scenario: A pest is reported within the default radius
    When Ana adds a "pests" field-book entry to "N1"
    Then Bob gets an e-mail "Pest near bed N1" in his language
    And Cyril and Ana get nothing
    And the e-mail names only the bed number

  Scenario: A gardener widens the radius to the whole garden
    Given Cyril saved pest radius 0 on his notification settings
    When Ana adds a "pests" field-book entry to "N1"
    Then Cyril gets the e-mail too

  Scenario: A gardener turns a category off
    Given Bob unchecked "pests" on his notification settings
    When Ana adds a "pests" field-book entry to "N1"
    Then Bob gets nothing

  Scenario: Invalid settings are ignored
    When Cyril saves a pest radius of -3
    Then his previous settings stay

  Scenario: The admin edits a template
    When the admin saves the Slovak "pest" template "Pozor, škodca pri {bed}!"
    And Ana reports a pest in "N1"
    Then a Slovak-speaking gardener in range gets that subject
    And clearing both fields of a language restores the built-in text

  Scenario: The admin sets the defaults
    When the admin saves defaults "task" by e-mail with radius 9 m
    Then gardeners without own settings use them

  Scenario: Gardeners cannot open the admin settings
    When a gardener opens "/admin/notifications"
    Then they are redirected away

  Scenario: Web Push subscription
    When a signed-in gardener posts a subscription to "/api/notifications/push"
    Then it is stored, another gardener cannot delete it, and its owner can
    And a signed-out request or an endpoint that is not on a known push service (or not https) is refused

  Scenario: Weekly digest
    Given Ana wrote entries in a bed that Bob also tends, and Bob enabled the digest
    When the cron endpoint is called with the right secret
    Then Bob gets a digest naming the bed, and Ana, who wrote everything, gets none
    And a second call within six days sends nothing
    And the endpoint answers 401 without the secret, and 404 when no secret is configured

  Scenario: Sign-in e-mail follows the user's language
    Given a user whose language is English
    When they request a sign-in link
    Then the e-mail subject is "Sign in to Hriadka" and it contains the link
