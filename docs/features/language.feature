Feature: Language
  The UI is in Slovak or English; the URL never contains the language. See ADR-0006.

  Scenario: Browser language decides on the first visit
    Given my browser prefers English
    And I have no language cookie
    When I open the sign-in page
    Then the page is in English

  Scenario: Fallback to the instance default
    Given my browser prefers German
    And DEFAULT_LOCALE is "sk"
    When I open the sign-in page
    Then the page is in Slovak

  Scenario: Switching language is remembered
    When I choose "EN" in the language switch
    Then the page is in English
    And it stays English on my next visit
