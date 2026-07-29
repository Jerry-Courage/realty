# Requirements Document

## Introduction

This document specifies the requirements for a unified User Settings Page in the Landevo/NITE Ghana real estate platform. The Settings Page allows all user roles (Buyer, Agent/Seller, Lands Commission Officer, Platform Admin) to view and update their profile information, payment/payout details, agent-specific credentials, and password through a single, role-aware interface accessible from the dashboard navigation.

## Glossary

- **User**: Any authenticated account on the platform (Buyer, Agent, Officer, or Admin)
- **Settings_Page**: The unified settings interface component accessible from the dashboard sidebar
- **Personal_Info_Section**: The section displaying and allowing updates to first name, last name, email, phone, and location
- **Payment_Section**: The section for managing MoMo (Mobile Money) or bank account details for payments and payouts
- **Agent_Profile_Section**: The section visible only to Agent role users for managing license number, experience, and role type
- **Password_Section**: The section for changing the user's authentication password
- **Backend_API**: The Django REST Framework server running on port 8080
- **User_Model**: The Django User model containing id, username, email, role, first_name, last_name, phone, location, momo_number, momo_provider, password
- **AgentProfile_Model**: The Django AgentProfile model containing license, experience, role_type, status, evidence
- **GHANA_LOCATIONS**: The predefined list of valid Ghana locations used in the location dropdown
- **Auth_Token**: The bearer token stored in localStorage as 'nite_auth_token' for authenticated requests

## Requirements

### Requirement 1: Display Settings Page

**User Story:** As a User, I want to access a Settings page from my dashboard, so that I can view and manage my account information.

#### Acceptance Criteria

1. THE Settings_Page SHALL include a visible, clickable "Settings" navigation item in the dashboard sidebar for all user roles (buyer, agent, officer, admin)
2. WHEN a User clicks the "Settings" navigation item, THE Settings_Page SHALL render the Personal_Info_Section, Payment_Section, and Password_Section in the main content area
3. WHERE the User role is 'agent', THE Settings_Page SHALL also render the Agent_Profile_Section; WHERE the User role is not 'agent', THE Settings_Page SHALL NOT render the Agent_Profile_Section
4. IF an unauthenticated user attempts to access the Settings_Page, THEN THE application SHALL redirect the user to the login screen

### Requirement 2: Manage Personal Information

**User Story:** As a User, I want to view and update my personal information, so that my profile remains accurate and current.

#### Acceptance Criteria

1. WHEN the Personal_Info_Section loads, THE Personal_Info_Section SHALL display pre-populated input fields for first_name, last_name, phone, and location, and a read-only display of the email field
2. THE location field SHALL be rendered as a dropdown populated with GHANA_LOCATIONS list items
3. IF a User clears the first_name or last_name field and attempts to submit, THEN THE Personal_Info_Section SHALL display a validation error for the empty required field and prevent submission
4. IF a User enters a phone value longer than 20 characters, THEN THE Personal_Info_Section SHALL reject the extra characters and cap the input at 20 characters
5. WHEN a User submits the Personal_Info_Section form with valid data, THE Settings_Page SHALL send a PATCH request to '/api/auth/me/' containing only the modified fields (first_name, last_name, phone, and/or location)
6. WHEN the PATCH request to '/api/auth/me/' returns a success response, THE Personal_Info_Section SHALL display a success notification for a minimum of 3 seconds
7. IF the PATCH request to '/api/auth/me/' returns an error response, THEN THE Personal_Info_Section SHALL display an error message for a minimum of 3 seconds describing the failure

### Requirement 3: Manage Payment and Payout Details

**User Story:** As a User, I want to configure my payment and payout account details, so that I can receive payments or make deposits.

#### Acceptance Criteria

1. THE Payment_Section SHALL provide a toggle or selector for payment type: 'momo' (Mobile Money) or 'bank' (Bank Account)
2. WHERE the User selects 'momo', THE Payment_Section SHALL display a momo_provider dropdown (options: 'momo' for MTN, 'telecel' for Telecel, 'airteltigo' for AirtelTigo) and a momo_number text input
3. WHERE the User selects 'bank', THE Payment_Section SHALL display input fields for bank name, account number, branch, and account name
4. WHEN the Payment_Section loads and the User_Model momo_provider value does NOT start with 'bank:', THE Payment_Section SHALL pre-select 'momo' mode and pre-populate momo_provider and momo_number from the User_Model values
5. WHEN the Payment_Section loads and the User_Model momo_provider value starts with 'bank:', THE Payment_Section SHALL pre-select 'bank' mode and parse the encoded value 'bank:{bankName}:{branch}:{accountName}' to pre-populate bank name, branch, and account name fields, and pre-populate account number from momo_number
6. IF a User submits the Payment_Section in 'momo' mode with an empty momo_number, an invalid momo_provider value, or a momo_number exceeding 20 characters, THEN THE Payment_Section SHALL display a field-level validation error and prevent submission
7. WHEN a User submits valid 'momo' payment details, THE Settings_Page SHALL send a PATCH request to '/api/auth/me/' with momo_number set to the entered number and momo_provider set to the selected provider value
8. WHEN a User submits valid 'bank' payment details, THE Settings_Page SHALL send a PATCH request to '/api/auth/me/' with momo_number set to the account number and momo_provider set to the encoded string 'bank:{bankName}:{branch}:{accountName}'
9. WHEN the PATCH request for payment details returns a success response, THE Payment_Section SHALL display a success notification
10. IF the PATCH request for payment details returns an error response, THEN THE Payment_Section SHALL display an error message indicating that the payment details could not be saved

### Requirement 4: Manage Agent Profile Information

**User Story:** As an Agent, I want to update my professional credentials, so that my agent profile reflects accurate licensing and experience information.

#### Acceptance Criteria

1. WHERE the User role is 'agent', THE Agent_Profile_Section SHALL display a license number text input (max 50 characters), an experience text input (max 30 characters), and a role_type dropdown with options 'Agent' and 'Independent'
2. WHEN the Agent_Profile_Section loads, THE Agent_Profile_Section SHALL pre-populate fields with data from the AgentProfile_Model associated with the User
3. IF no AgentProfile_Model exists for the User, THEN THE Agent_Profile_Section SHALL display empty input fields
4. WHEN an Agent enters data exceeding the maximum character length for license (50 characters) or experience (30 characters), THE Agent_Profile_Section SHALL prevent further input beyond the maximum length
5. IF an Agent submits the agent profile form with any required field (license, experience, or role_type) empty, THEN THE Agent_Profile_Section SHALL display a validation error message indicating which fields are required and prevent submission
6. WHEN an Agent submits valid agent profile information, THE Settings_Page SHALL send a POST request to '/api/agents/' with license, experience, and role_type fields
7. WHEN the POST request to '/api/agents/' returns a success response, THE Settings_Page SHALL display a success notification indicating that the agent profile has been saved
8. IF the POST request to '/api/agents/' returns an error response, THEN THE Settings_Page SHALL display an error message indicating that the profile update failed
9. WHERE the User role is 'agent', THE Agent_Profile_Section SHALL display the AgentProfile status field as read-only text showing one of: 'unverified', 'pending_officer', 'pending_admin', or 'verified'

### Requirement 5: Change User Password

**User Story:** As a User, I want to change my password, so that I can maintain account security.

#### Acceptance Criteria

1. THE Password_Section SHALL display three password input fields: current password, new password, and confirm new password
2. WHEN a User submits the password change form, THE Settings_Page SHALL validate that new password matches confirm new password
3. IF the new password field length is less than 8 characters, THEN THE Settings_Page SHALL display a validation error message and prevent form submission
4. IF new password does not match confirm new password, THEN THE Settings_Page SHALL display a validation error message and prevent form submission
5. WHEN all client-side validation passes, THE Settings_Page SHALL send a POST request to '/api/auth/change-password/' with current_password and new_password fields
6. WHEN the password change request returns a success response, THE Settings_Page SHALL display a success notification and clear all three password input fields
7. IF the password change request returns an error response, THEN THE Settings_Page SHALL display an error notification indicating the failure reason and retain the field values

### Requirement 6: Implement Backend Password Change Endpoint

**User Story:** As the Backend_API, I want to provide a secure password change endpoint, so that users can update their passwords.

#### Acceptance Criteria

1. THE Backend_API SHALL expose a POST endpoint at '/api/auth/change-password/'
2. THE '/api/auth/change-password/' endpoint SHALL require authentication via Auth_Token and return 401 for unauthenticated requests
3. WHEN the endpoint receives a request, THE endpoint SHALL validate that new_password field length is at least 8 characters
4. IF new_password field length is less than 8 characters, THEN THE endpoint SHALL return a 400 error response with a message indicating the password length requirement
5. WHEN new_password length validation passes, THE endpoint SHALL verify that current_password matches the authenticated User's stored password
6. IF current_password does not match the authenticated User's stored password, THEN THE endpoint SHALL return a 400 error response with the message "Current password is incorrect"
7. WHEN current_password validation passes, THE endpoint SHALL update the authenticated User's password to new_password using Django's set_password method followed by save()
8. WHEN the password update succeeds, THE endpoint SHALL return a 200 success response
9. IF the password update fails due to an unexpected error, THEN THE endpoint SHALL return a 500 error response with a descriptive error message and preserve the original password unchanged

### Requirement 7: Provide Frontend API Method for Password Change

**User Story:** As the frontend application, I want a reusable API method for password changes, so that the Settings_Page can call the backend password endpoint consistently.

#### Acceptance Criteria

1. THE api.ts module SHALL export a method 'changePassword' that accepts currentPassword and newPassword as string parameters
2. THE 'changePassword' method SHALL include the Auth_Token in the Authorization header and 'Content-Type: application/json' in all requests
3. WHEN the backend request returns an HTTP 2xx status, THE 'changePassword' method SHALL return the parsed response body
4. IF the backend request returns an HTTP 4xx or 5xx status, THEN THE 'changePassword' method SHALL throw an Error containing the failure message from the backend response body

### Requirement 8: Integrate Settings Page into Role-Based Navigation

**User Story:** As a User, I want the Settings option available in my dashboard navigation, so that I can easily navigate to my settings.

#### Acceptance Criteria

1. THE dashboard sidebar navigation SHALL include a "Settings" navigation item for all user roles (Buyer, Agent, Lands Commission Officer, Platform Admin)
2. WHEN a User clicks the "Settings" navigation item, THE application SHALL render the Settings_Page in the main content area
3. WHEN the Settings_Page is the active view, THE "Settings" navigation item SHALL display a visual active state distinguishing it from inactive navigation items

### Requirement 9: Preserve Existing Design Consistency

**User Story:** As a User, I want the Settings page to look and feel consistent with the rest of the application, so that my experience is seamless.

#### Acceptance Criteria

1. THE Settings_Page SHALL use inline styles and App.css classes applied in existing dashboard panels
2. THE Settings_Page SHALL apply glassmorphism card styling with backdrop-filter blur effect matching other dashboard components
3. THE Settings_Page SHALL use the blue accent color for buttons, links, and interactive elements matching existing dashboard components
4. THE Settings_Page form input styling SHALL match the form input styling used in the OnboardingWizard component
5. THE Settings_Page layout SHALL apply responsive layout breakpoints matching the existing dashboard layout breakpoints

### Requirement 10: Handle Authentication State

**User Story:** As the Settings_Page, I want to ensure the User is authenticated before displaying sensitive information, so that unauthorized access is prevented.

#### Acceptance Criteria

1. WHEN the Settings_Page component mounts, THE Settings_Page SHALL verify that Auth_Token exists in localStorage under key 'nite_auth_token'
2. IF Auth_Token does not exist in localStorage, THEN THE Settings_Page SHALL redirect the User to the login screen
3. THE Settings_Page SHALL include the Auth_Token in the Authorization header for all API requests it makes
4. IF any Settings_Page API request returns a 401 Unauthorized response, THEN THE Settings_Page SHALL clear the Auth_Token from localStorage and redirect the User to the login screen
