Feature: Tasks
  Recurring garden tasks (daily, weekly, monthly, seasonal) with one assignee or none (ADR-0029). Gardeners never
  see who holds someone else's task (ADR-0007).

  Scenario: Admin creates a task
    Given the admin
    When they create the weekly task "Water the herbs"
    Then it is listed as unassigned on /admin/tasks and as open for every gardener
    And an empty title or an unknown recurrence is refused

  Scenario: Anyone can claim an open task
    Given an unassigned task
    When a gardener claims it
    Then it moves to their "Mine" list and disappears from everyone else's lists
    And a second gardener claiming it gets a conflict

  Scenario: Release
    Given a task a gardener holds
    When they give it back
    Then it is open again, and nobody else can release it for them

  Scenario: Complete per occurrence
    Given a weekly task assigned to a gardener
    When they complete it
    Then it shows as done this week, and completing again is refused
    And in the next week it is open for completion again

  Scenario: Only the assignee completes an assigned task
    Given a task assigned to Eva
    When Ida tries to complete it
    Then she is refused

  Scenario: Admin assigns and deletes
    Given a task
    When the admin assigns it to a gardener, then unassigns it, then deletes it
    Then each step is reflected in the lists, and gardeners cannot do any of these
