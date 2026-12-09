Feature: Deployment
  A volunteer can deploy one garden from the docs alone, on Vercel with Neon or on their own server. See ADR-0033.

  Scenario: The guide documents every setting
    Given the app reads an environment variable
    Then docs/deployment.md lists it in the environment reference

  Scenario: Vercel runs the scheduled work
    Given the app is deployed on Vercel with CRON_SECRET set
    When Vercel calls /api/cron/digest every Monday with the bearer secret
    Then the digest, waitlist reminders and purge run

  Scenario: The scheduled endpoint is closed to strangers
    Given CRON_SECRET is set
    When a request has no or a wrong bearer secret
    Then the endpoint answers 401
    And without CRON_SECRET it answers 404

  Scenario: Migrations need no manual step
    Given an empty database
    When the app starts
    Then the schema is created and the app serves requests

  Scenario: The guide explains backups
    Then the guide describes database dump, photo copy and restore
