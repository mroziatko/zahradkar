Feature: Retention and account deletion
  Waitlist data is kept only for a limited time and deleting an account removes personal data while the garden's
  records stay. See ADR-0032, ADR-0007.

  Scenario: A closed waitlist entry leaves the list at once
    Given an applicant accepted an offer, or the admin removed the entry (withdrawal)
    Then the entry is no longer on the admin waitlist and holds no offer or link
    And the row is kept until the retention period ends

  Scenario: Closed entries are deleted after the retention period
    Given an entry was closed more than 12 months ago (WAITLIST_RETENTION_MONTHS, default 12)
    When the hourly timer or the cron endpoint runs
    Then the entry is deleted
    And entries closed more recently and open entries are kept

  Scenario: Applying again after being closed
    Given an e-mail has a closed entry
    When the person applies again
    Then the entry is reopened as unverified and a new verification e-mail is sent

  Scenario: A gardener deletes their account
    Given a gardener with photos and field-book entries
    When they confirm on the account page
    Then their photos are deleted from storage and the database
    And their field-book entries stay with no author ("former gardener")
    And their account, sessions, settings and push subscriptions are gone
    And they are signed out

  Scenario: Deleting needs confirmation
    When a gardener submits the delete form without ticking the confirmation
    Then nothing is deleted

  Scenario: Admins cannot be deleted
    Given a user with role admin
    Then the account page explains this and no account is deleted
    And the people page shows no delete button for admins

  Scenario: The admin deletes a gardener
    When the admin deletes a gardener on the people page
    Then the same deletion applies
