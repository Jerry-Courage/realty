# Implementation Tasks

- [x] 1. Add ChangePasswordView to Django backend
  - Add `ChangePasswordView` class to `api/views.py` that accepts POST with `current_password` and `new_password`, validates new password length (min 8 chars), verifies current password with `user.check_password()`, updates with `user.set_password()` and `user.save()`, and returns appropriate HTTP responses
  - Register the new view in `api/urls.py` at path `auth/change-password/`
  - _Requirements: 6_

- [x] 2. Add changePassword method to api.ts
  - Add `changePassword(currentPassword, newPassword)` method to the `api` object in `src/api.ts`
  - Method should POST to `/api/auth/change-password/` with `current_password` and `new_password` in body, using existing `getHeaders()` for auth token
  - Throw Error with backend error message on 4xx/5xx responses
  - _Requirements: 7_

- [x] 3. Create SettingsPage component skeleton with auth check
  - Define `SettingsPage` function component in `src/App.tsx` with all required state variables (personal info, payment, agent profile, password, UI state)
  - Add `useEffect` that checks for `nite_auth_token` in localStorage and redirects to login if absent, otherwise calls `api.getCurrentUser()` and pre-populates form state
  - Render outer glassmorphism container with page title "Account Settings"
  - _Requirements: 1, 10_

- [-] 4. Implement PersonalInfoSection inside SettingsPage
  - Render a glassmorphism card section with heading "Personal Information"
  - Include form inputs for first name, last name (required), email (read-only), phone (max 20 chars), and location dropdown (using GHANA_LOCATIONS array)
  - Validate required fields and phone length before submission
  - On submit, PATCH `/api/auth/me/` with only modified fields and display success/error notification for minimum 3 seconds
  - _Requirements: 2_

- [~] 5. Implement PaymentSection inside SettingsPage
  - Render a glassmorphism card section with heading "Payment & Payout Details"
  - Add segmented toggle between MoMo and Bank modes
  - Show MoMo fields (provider dropdown + number input) or Bank fields (bank name, account number, branch, account holder) based on selection
  - Pre-populate from user data on mount, parsing `bank:{name}:{branch}:{holder}` encoding for bank mode
  - Encode bank details as `momo_provider = "bank:{bankName}:{branch}:{accountName}"` on submit, PATCH `/api/auth/me/`
  - _Requirements: 3_

- [~] 6. Implement AgentProfileSection inside SettingsPage
  - Render a glassmorphism card section with heading "Agent Credentials" only when `user.role === 'agent'`
  - Include license input (max 50 chars), experience input (max 30 chars), role type dropdown (Agent/Independent), and read-only status badge
  - Status badge uses color coding: red for unverified, yellow for pending states, green for verified
  - Pre-populate from AgentProfile data; POST to `/api/agents/` on submit with validation
  - _Requirements: 4_

- [~] 7. Implement PasswordSection inside SettingsPage
  - Render a glassmorphism card section with heading "Change Password"
  - Include three password inputs: current password, new password (min 8 chars), confirm new password
  - Add password visibility toggle using eye icon
  - Validate length >= 8 and passwords match before calling `api.changePassword()`
  - On success clear all three fields; on error retain values and display backend error message
  - _Requirements: 5_

- [~] 8. Add notification banner to SettingsPage
  - Add `notification` state of type `{ type: 'success' | 'error'; message: string } | null`
  - Render notification banner at top of settings page: green for success, red for error
  - Auto-dismiss after 3 seconds using setTimeout
  - Wire up all section submit handlers to call the notification helper
  - _Requirements: 2, 3, 4, 5_

- [~] 9. Add Settings nav item to all four role dashboards
  - Add "Settings" nav button with gear/cog SVG icon to buyer, agent, officer, and admin dashboard sidebars in `src/App.tsx`
  - Button sets `activeView` to `'settings'` on click with blue active state (`background: rgba(59,130,246,0.1)`, `color: #3b82f6`, `fontWeight: 700`)
  - Add `{activeView === 'settings' && <SettingsPage currentUser={currentUser} onLogout={handleLogout} />}` to each dashboard's main content area
  - _Requirements: 8_

- [~] 10. Handle 401 responses and end-to-end verification
  - Wrap all SettingsPage API calls in try/catch and handle 401 by clearing `nite_auth_token` from localStorage and redirecting to login
  - Verify the full flow works for each role: buyer, agent, officer, admin
  - Confirm AgentProfileSection only visible for agent role
  - Confirm password change, personal info update, and payment update all work end-to-end
  - _Requirements: 10, 1, 2, 3, 4, 5_
