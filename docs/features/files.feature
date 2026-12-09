Feature: Uploading photos
  Photos (field book, pests, map underlay) are stored in S3-compatible storage and served by the app
  after an access check. See ADR-0012.

  Background:
    Given "eva@example.com" is signed in as gardener

  Scenario: Upload a photo and read it back
    When she uploads a PNG photo
    Then the upload succeeds with a link to the file
    And opening the link returns the same photo as "image/png"

  Scenario: Files are private to signed-in users
    Given a photo was uploaded
    When someone who is not signed in opens its link
    Then they get "401 Unauthorized"

  Scenario: Only real images are accepted
    When she uploads an SVG file named "x.png" declared as "image/png"
    Then the upload is refused as an unsupported type

  Scenario: Size limit
    When she uploads an image larger than 10 MB
    Then the upload is refused as too large

  Scenario: Signed-out users can't upload
    Given nobody is signed in
    When a photo is uploaded
    Then the upload is refused as unauthorized
