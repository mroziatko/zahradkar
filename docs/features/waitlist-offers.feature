Feature: Admin waitlist and offers
  The admin sees the waitlist in order, offers a free bed by e-mail and the applicant accepts with one click, which
  creates the account. An unanswered offer only reminds the admin; it is never passed on automatically. See ADR-0031, ADR-0011.

  Scenario: Only admins see the waitlist
    When a gardener or a visitor opens the admin waitlist
    Then they are sent away

  Scenario: The list is ordered and shows free beds
    Given applicants joined the waitlist
    When the admin opens the admin waitlist
    Then applicants appear oldest first with preference and e-mail status
    And only active beds without a gardener and without an open offer can be offered

  Scenario: Offer a bed
    Given a verified applicant without an offer
    When the admin picks a free bed and offers it
    Then an e-mail from the "waitlist" template with a one-click link is sent to the applicant
    And the bed is no longer offered to anyone else
    And if the e-mail cannot be sent the offer is cleared and the admin can retry

  Scenario: Unverified applicants cannot be offered a bed
    Given an applicant who has not confirmed the e-mail
    Then the admin sees no offer button for them

  Scenario: Accept with one click
    Given an applicant holds an offer
    When they open the link from the e-mail
    Then nothing changes yet and a page asks them to confirm
    When they confirm
    Then an account with that e-mail is created (or the existing one is used)
    And the bed is assigned to it
    And the waitlist entry with their data is deleted
    And the page says to sign in with an e-mail link

  Scenario: The link works once
    When the used or an unknown link is opened again
    Then the page says the offer is no longer valid

  Scenario: One bed, one offer
    Given a bed already has an open offer
    When an admin offers the same bed to another applicant
    Then the second offer is refused

  Scenario: Withdraw an offer
    Given an open offer
    When the admin withdraws it
    Then the bed is free again and the applicant keeps their place

  Scenario: Reminder after seven days
    Given an offer unanswered for 7 days
    Then the admin list flags it, and every admin gets one reminder e-mail
    And the offer stays open, nothing is passed to the next person
