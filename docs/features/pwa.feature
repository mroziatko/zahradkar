Feature: Installable app
  The garden app can be installed on a phone and tells gardeners when they are offline. See ADR-0025.

  Scenario: The browser can install the app
    When a browser loads any page
    Then the page links a web app manifest with name, standalone display, start URL and 192 and 512 px icons
    And the icons are served

  Scenario: Install button
    Given the browser considers the app installable
    When a signed-in gardener opens any page
    Then an install button is shown and pressing it opens the install prompt

  Scenario: Offline
    Given the service worker is registered
    When the network is down and the gardener opens a page
    Then a static offline notice in Slovak and English is shown, and no private page is ever cached

  Scenario: Push subscription per device
    See "Web Push subscription" in notifications.feature.
