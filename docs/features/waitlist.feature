Feature: Public waitlist form
  Anyone can ask for a bed without an account. The e-mail is verified by a link; spam is stopped by a honeypot and a
  rate limit, without a CAPTCHA. See ADR-0030.

  Scenario: The sign-in page links to the waitlist
    When someone opens the sign-in page
    Then there is a link to the waitlist form

  Scenario: An applicant joins the waitlist
    Given the waitlist form is open
    When they fill in name, e-mail, a bed preference and a note and tick the consent
    Then the page says to check the inbox
    And an e-mail with a verification link is sent to them
    And the entry is not verified yet
    When they open the link
    Then the page says they are on the waitlist
    And the entry is verified

  Scenario: Consent is required
    When someone submits the form without ticking the consent
    Then nothing is stored and the form shows an error

  Scenario: Invalid details are refused
    When someone submits an e-mail that is not an e-mail, or an unknown preference
    Then nothing is stored and the form shows an error

  Scenario: A bot fills the honeypot
    When a request fills the hidden "website" field
    Then it looks successful but nothing is stored and no e-mail is sent

  Scenario: Too many submissions
    When one client address submits more than 5 forms within an hour
    Then further submissions are refused with a "too many attempts" message

  Scenario: Unknown verification link
    When someone opens a verification link with an unknown token
    Then the form shows that the link is not valid

  Scenario: A verified address is not overwritten
    Given "eva@example.com" is verified on the waitlist
    When someone submits the form again with that e-mail
    Then the stored entry is unchanged and no e-mail is sent
