# Design Document: User Settings Page

## Overview

This document describes the technical design for implementing a unified User Settings Page in the Landevo/NITE Ghana real estate platform. The Settings Page provides a centralized interface for all authenticated users (Buyer, Agent/Seller, Lands Commission Officer, Platform Admin) to manage their profile information, payment/payout details, agent-specific credentials, and password security.

### Key Design Goals

1. **Role-Aware UI**: Render sections conditionally based on user role (e.g., Agent_Profile_Section only for agents)
2. **Consistent Design Language**: Match existing glassmorphism styling, blue accents (#3b82f6), and inline-style patterns from OnboardingWizard and dashboard panels
3. **Single Page Architecture**: All components live within App.tsx as function components (no separate component files)
4. **Secure Authentication**: Enforce token-based auth checks and handle 401 responses gracefully
5. **Django REST Integration**: New backend endpoint for password changes, existing `/api/auth/me/` for profile updates

### Technology Stack

- **Frontend**: React + TypeScript (App.tsx monolith), inline styles + App.css
- **Backend**: Django REST Framework (port 8080)
- **Authentication**: Token-based (localStorage key: `nite_auth_token`)
- **API Client**: `src/api.ts` with existing patterns
- **Styling**: Dark glassmorphism with `backdrop-filter: blur(12px)`, blue accent color `#3b82f6`

---

## Architecture

### Component Hierarchy

```
App.tsx
└── SettingsPage (function component)
    ├── PersonalInfoSection
    ├── PaymentSection
    │   ├── MomoForm (when paymentType === 'momo')
    │   └── BankForm (when paymentType === 'bank')
    ├── AgentProfileSection (conditionally rendered for role === 'agent')
    └── PasswordSection
```

### Data Flow

```mermaid
graph TD
    A[User clicks Settings nav] --> B[SettingsPage mounts]
    B --> C{Auth token exists?}
    C -->|No| D[Redirect to login]
    C -->|Yes| E[Fetch current user data]
    E --> F[GET /api/auth/me/]
    F --> G[Populate form fields]
    G --> H[User edits fields]
    H --> I[User submits section]
    I --> J{Which section?}
    J -->|Personal Info| K[PATCH /api/auth/me/]
    J -->|Payment| L[PATCH /api/auth/me/]
    J -->|Agent Profile| M[POST /api/agents/]
    J -->|Password| N[POST /api/auth/change-password/]
    K --> O[Display success/error]
    L --> O
    M --> O
    N --> O
```

### Navigation Integration

The Settings navigation item will be added to all four role-based dashboard sidebar menus:

1. **Buyer Dashboard** sidebar
2. **Agent Dashboard** sidebar
3. **Lands Commission Officer Dashboard** sidebar
4. **Platform Admin Dashboard** sidebar

Active state styling will follow existing dashboard nav patterns (blue highlight, bold text).

---

## Components and Interfaces

### SettingsPage Component

**Location**: `src/App.tsx` (function component)

**State Management**:

```typescript
interface SettingsPageState {
  // Personal Info
  firstName: string;
  lastName: string;
  phone: string;
  location: string;

  // Payment/Payout
  paymentType: "momo" | "bank";
  momoNumber: string;
  momoProvider: string; // 'momo', 'telecel', 'at'
  bankName: string;
  bankAccount: string;
  bankBranch: string;
  bankAccountName: string;

  // Agent Profile (when role === 'agent')
  agentLicense: string;
  agentExperience: string;
  agentRoleType: "Agent" | "Independent";
  agentStatus: string; // read-only display

  // Password
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;

  // UI state
  loading: boolean;
  notification: { type: "success" | "error"; message: string } | null;
}
```

**Lifecycle**:

1. **Mount**: Check `localStorage.getItem('nite_auth_token')`
   - If absent → redirect to login
   - If present → fetch user data via `api.getCurrentUser()`
2. **Populate**: Pre-fill all form fields from user data
3. **Submit**: Handle section-specific submissions with loading states
4. **Unmount**: Clear sensitive state (passwords)

### PersonalInfoSection

**Purpose**: Display and update first name, last name, phone, and location.

**Fields**:

- `firstName` (text input, required, max 100 chars)
- `lastName` (text input, required, max 100 chars)
- `email` (read-only display)
- `phone` (text input, required, max 20 chars)
- `location` (dropdown, required, options from `GHANA_LOCATIONS`)

**Validation**:

- First name and last name must not be empty
- Phone number max length: 20 characters
- Location must match one of the predefined Ghana locations

**API Interaction**:

- **Endpoint**: `PATCH /api/auth/me/`
- **Payload**: `{ first_name, last_name, phone, location }`
- **Success**: Display success notification for 3+ seconds
- **Error**: Display error message from backend response

**Styling Pattern** (matching OnboardingWizard):

```typescript
// Input wrapper
<div className="ob-input-wrap">
  <span className="ob-input-icon">
    <svg>...</svg> // Icon (person, phone, location)
  </span>
  <input
    type="text"
    placeholder="..."
    value={firstName}
    onChange={e => setFirstName(e.target.value)}
    required
    style={{
      width: '100%',
      height: '48px',
      padding: '0 14px 0 44px',
      borderRadius: '12px',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      background: '#161F2E',
      color: '#F8FAFC',
      fontSize: '0.9rem',
      outline: 'none'
    }}
  />
</div>
```

### PaymentSection

**Purpose**: Configure MoMo or bank account for payments/payouts.

**Payment Type Toggle**:

- Segmented control: `'momo'` | `'bank'`
- Styled similar to OnboardingWizard payment type switcher

**MoMo Mode Fields** (when `paymentType === 'momo'`):

- `momoProvider` (dropdown: MTN 🟡, Telecel 🔴, AirtelTigo 🔵)
- `momoNumber` (text input, max 20 chars, required)

**Bank Mode Fields** (when `paymentType === 'bank'`):

- `bankName` (text input, required)
- `bankAccount` (text input, required)
- `bankBranch` (text input, required)
- `bankAccountName` (text input, required)

**Data Encoding**:

- **MoMo**: Store `momo_number` and `momo_provider` as-is
- **Bank**: Encode as `momo_provider = "bank:{bankName}:{branch}:{accountName}"`, `momo_number = {accountNumber}`

**Pre-population Logic**:

```typescript
useEffect(() => {
  if (user.momo_provider && user.momo_provider.startsWith("bank:")) {
    // Parse: "bank:GCB:Accra Main:Kwame Asante"
    const [_, bankName, branch, accountName] = user.momo_provider.split(":");
    setPaymentType("bank");
    setBankName(bankName);
    setBankBranch(branch);
    setBankAccountName(accountName);
    setBankAccount(user.momo_number);
  } else {
    setPaymentType("momo");
    setMomoProvider(user.momo_provider || "momo");
    setMomoNumber(user.momo_number || "");
  }
}, [user]);
```

**Validation**:

- MoMo: `momoNumber` must not be empty, max 20 chars
- Bank: All fields required (bankName, bankAccount, bankBranch, bankAccountName)

**API Interaction**:

- **Endpoint**: `PATCH /api/auth/me/`
- **Payload (MoMo)**: `{ momo_number, momo_provider }`
- **Payload (Bank)**: `{ momo_number: accountNumber, momo_provider: "bank:{bankName}:{branch}:{accountName}" }`
- **Success**: Display success notification
- **Error**: Display error message

### AgentProfileSection

**Conditional Rendering**: Only render when `user.role === 'agent'`

**Fields**:

- `license` (text input, required, max 50 chars)
- `experience` (text input, required, max 30 chars)
- `roleType` (dropdown: 'Agent' | 'Independent')
- `status` (read-only badge display: 'unverified' | 'pending_officer' | 'pending_admin' | 'verified')

**Pre-population**:

- Fetch agent profile data on mount
- If `AgentProfile` doesn't exist, display empty fields

**Validation**:

- All fields required (license, experience, roleType)
- License max length: 50 characters
- Experience max length: 30 characters

**API Interaction**:

- **Endpoint**: `POST /api/agents/`
- **Payload**: `{ license, experience, role_type }`
- **Success**: Display success notification
- **Error**: Display error message

**Status Badge Styling**:

```typescript
const statusColors = {
  unverified: { bg: 'rgba(239, 68, 68, 0.1)', text: '#EF4444', label: 'Unverified' },
  pending_officer: { bg: 'rgba(251, 191, 36, 0.1)', text: '#FBBF24', label: 'Pending Officer Review' },
  pending_admin: { bg: 'rgba(251, 191, 36, 0.1)', text: '#FBBF24', label: 'Pending Admin Approval' },
  verified: { bg: 'rgba(34, 197, 94, 0.1)', text: '#22C55E', label: 'Verified Agent' }
};

<div style={{
  display: 'inline-block',
  padding: '6px 14px',
  borderRadius: '8px',
  background: statusColors[agentStatus].bg,
  color: statusColors[agentStatus].text,
  fontSize: '0.8rem',
  fontWeight: 700
}}>
  {statusColors[agentStatus].label}
</div>
```

### PasswordSection

**Purpose**: Allow users to change their authentication password.

**Fields**:

- `currentPassword` (password input, required)
- `newPassword` (password input, required, min 8 chars)
- `confirmPassword` (password input, required)

**Validation** (client-side):

1. `newPassword.length >= 8`
2. `newPassword === confirmPassword`
3. All fields must not be empty

**API Interaction**:

- **Endpoint**: `POST /api/auth/change-password/`
- **Payload**: `{ current_password, new_password }`
- **Success**: Display success notification, clear all password fields
- **Error**: Display error message (e.g., "Current password is incorrect"), retain field values

**Password Visibility Toggle**:

- Eye icon button to toggle between `type="password"` and `type="text"`
- Matches existing OnboardingWizard pattern

---

## Data Models

### User Model (Django)

**Relevant Fields**:

```python
class User(AbstractUser):
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    momo_number = models.CharField(max_length=20, blank=True, null=True)
    momo_provider = models.CharField(max_length=20, blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    location = models.CharField(max_length=100, blank=True, null=True)
    password = models.CharField(max_length=128)  # hashed
```

### AgentProfile Model (Django)

**Relevant Fields**:

```python
class AgentProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    status = models.CharField(max_length=30, choices=STATUS_CHOICES)
    license = models.CharField(max_length=50, blank=True, null=True)
    experience = models.CharField(max_length=30, default='1 Year')
    role_type = models.CharField(max_length=30, default='Independent')
```

### Frontend Type Definitions

**Location**: `src/types.ts` (add if not exists)

```typescript
export interface UserSettings {
  id: number;
  username: string;
  email: string;
  role: "buyer" | "agent" | "officer" | "admin";
  first_name: string;
  last_name: string;
  phone: string;
  location: string;
  momo_number: string;
  momo_provider: string;
}

export interface AgentProfileSettings {
  id: number;
  status: "unverified" | "pending_officer" | "pending_admin" | "verified";
  license: string;
  experience: string;
  role_type: "Agent" | "Independent";
}
```

---

## Correctness Properties

_This feature involves UI rendering, form validation, and API integration with Django backend. Property-based testing is NOT appropriate because:_

1. **UI Rendering**: Settings page displays forms with conditional sections based on user role
2. **External Service Dependency**: All operations depend on Django REST API responses
3. **Side-Effect Operations**: Password changes, profile updates are one-shot operations
4. **Deterministic Validation**: Form validation rules are simple and deterministic (e.g., min length, required fields)

**Testing Strategy**: Example-based unit tests and integration tests (see Testing Strategy section below).

---

## Error Handling

### Authentication Errors

**Scenario**: Token expired or invalid

**Handling**:

1. All API requests include `Authorization: Bearer {token}` header
2. If any API call returns `401 Unauthorized`:
   - Clear `localStorage.removeItem('nite_auth_token')`
   - Clear user state
   - Redirect to login screen
3. Display toast notification: "Session expired. Please log in again."

### Validation Errors

**Scenario**: Client-side validation fails

**Handling**:

1. Display inline error message below the invalid field
2. Prevent form submission
3. Highlight invalid fields with red border

**Example**:

```typescript
{errors.firstName && (
  <span style={{
    display: 'block',
    color: '#EF4444',
    fontSize: '0.75rem',
    marginTop: '4px'
  }}>
    {errors.firstName}
  </span>
)}
```

### Backend Errors

**Scenario**: API request fails (4xx or 5xx)

**Handling**:

1. Parse error message from response body
2. Display notification banner at top of settings page
3. Retain form field values (except passwords on success)
4. Log error to console for debugging

**Notification Component**:

```typescript
{notification && (
  <div style={{
    padding: '12px 20px',
    borderRadius: '12px',
    marginBottom: '20px',
    background: notification.type === 'success'
      ? 'rgba(34, 197, 94, 0.1)'
      : 'rgba(239, 68, 68, 0.1)',
    border: `1px solid ${notification.type === 'success' ? '#22C55E' : '#EF4444'}`,
    color: notification.type === 'success' ? '#22C55E' : '#EF4444',
    fontSize: '0.85rem',
    fontWeight: 600
  }}>
    {notification.message}
  </div>
)}
```

### Network Errors

**Scenario**: Backend server unreachable

**Handling**:

1. Catch `fetch` errors (e.g., `TypeError: Failed to fetch`)
2. Display user-friendly message: "Unable to connect to server. Please check your internet connection."
3. Provide retry button

---

## Testing Strategy

### Unit Tests

**Focus Areas**:

1. **Form Validation Logic**:
   - Test password length validation (min 8 chars)
   - Test password match validation (newPassword === confirmPassword)
   - Test phone number max length (20 chars)
   - Test required field validation (firstName, lastName, etc.)

2. **Data Encoding/Decoding**:
   - Test bank account encoding: `"bank:{name}:{branch}:{holder}"`
   - Test bank account parsing on pre-population
   - Test MoMo provider mapping (momo, telecel, at)

3. **Role-Based Rendering**:
   - Test AgentProfileSection renders when `user.role === 'agent'`
   - Test AgentProfileSection does not render for other roles
   - Test Settings nav item appears in all role dashboards

**Example Test** (using Jest + React Testing Library):

```typescript
describe('PasswordSection Validation', () => {
  it('should reject passwords shorter than 8 characters', () => {
    const { getByLabelText, getByText } = render(<SettingsPage />);

    fireEvent.change(getByLabelText('New Password'), { target: { value: 'short' } });
    fireEvent.change(getByLabelText('Confirm Password'), { target: { value: 'short' } });
    fireEvent.click(getByText('Change Password'));

    expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
  });

  it('should reject mismatched passwords', () => {
    const { getByLabelText, getByText } = render(<SettingsPage />);

    fireEvent.change(getByLabelText('New Password'), { target: { value: 'password123' } });
    fireEvent.change(getByLabelText('Confirm Password'), { target: { value: 'password456' } });
    fireEvent.click(getByText('Change Password'));

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
  });
});
```

### Integration Tests

**Focus Areas**:

1. **API Interaction**:
   - Test `PATCH /api/auth/me/` updates profile correctly
   - Test `POST /api/auth/change-password/` changes password
   - Test `POST /api/agents/` updates agent profile
   - Test 401 response triggers logout and redirect

2. **End-to-End Flows**:
   - User logs in → navigates to Settings → updates personal info → sees success message
   - Agent user updates license → sees "Pending Officer Review" status
   - User changes password with incorrect current password → sees error message

**Example Test** (using Cypress):

```typescript
describe("Settings Page - Personal Info Update", () => {
  beforeEach(() => {
    cy.login("buyer@test.com", "password123"); // Custom command
    cy.visit("/dashboard");
    cy.contains("Settings").click();
  });

  it("should update personal information successfully", () => {
    cy.get('input[placeholder="Kwame"]').clear().type("John");
    cy.get('input[placeholder="Asante"]').clear().type("Doe");
    cy.get('input[placeholder="+233 24 412 3456"]')
      .clear()
      .type("+233 20 111 2222");
    cy.get("button").contains("Save Changes").click();

    cy.contains("Profile updated successfully").should("be.visible");
  });
});
```

### Manual Testing Checklist

- [ ] Settings nav item visible in Buyer, Agent, Officer, and Admin dashboards
- [ ] Clicking Settings nav item renders SettingsPage
- [ ] Personal info fields pre-populate correctly from user data
- [ ] Payment section toggles between MoMo and Bank modes
- [ ] Bank account data persists and decodes correctly on page reload
- [ ] Agent profile section only visible for agent role users
- [ ] Agent status badge displays correct color and label
- [ ] Password change succeeds with valid inputs
- [ ] Password change fails with incorrect current password
- [ ] Validation errors display inline for all sections
- [ ] Success notifications auto-dismiss after 3+ seconds
- [ ] Unauthenticated access redirects to login
- [ ] 401 responses clear token and redirect to login

---

## Implementation Plan

### Phase 1: Backend Password Change Endpoint

**File**: `api/views.py`

**Implementation**:

```python
from django.contrib.auth import authenticate
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        current_password = request.data.get('current_password')
        new_password = request.data.get('new_password')

        # Validate new password length
        if not new_password or len(new_password) < 8:
            return Response(
                {'error': 'New password must be at least 8 characters'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Verify current password
        if not user.check_password(current_password):
            return Response(
                {'error': 'Current password is incorrect'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Update password
        user.set_password(new_password)
        user.save()

        return Response({'success': True}, status=status.HTTP_200_OK)
```

**File**: `api/urls.py`

**Add Route**:

```python
from .views import ChangePasswordView

urlpatterns = [
    # ... existing routes
    path('auth/change-password/', ChangePasswordView.as_view(), name='change-password'),
]
```

### Phase 2: Frontend API Method

**File**: `src/api.ts`

**Add Method**:

```typescript
export const api = {
  // ... existing methods

  async changePassword(currentPassword: string, newPassword: string) {
    const res = await fetch("/api/auth/change-password/", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || "Password change failed");
    }

    return res.json();
  },
};
```

### Phase 3: SettingsPage Component

**File**: `src/App.tsx`

**Implementation Steps**:

1. Define `SettingsPage` function component with state management
2. Implement `useEffect` for auth check and user data fetching
3. Build `PersonalInfoSection` with form inputs and submit handler
4. Build `PaymentSection` with MoMo/Bank toggle and encoding logic
5. Build `AgentProfileSection` with conditional rendering
6. Build `PasswordSection` with validation and API call
7. Add notification component for success/error messages
8. Style components with inline styles matching OnboardingWizard patterns

**Glassmorphism Card Wrapper**:

```typescript
<div style={{
  background: 'rgba(13, 22, 41, 0.94)',
  backdropFilter: 'blur(12px)',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  borderRadius: '16px',
  padding: '24px',
  marginBottom: '20px',
  color: '#F8FAFC'
}}>
  {/* Section content */}
</div>
```

### Phase 4: Navigation Integration

**File**: `src/App.tsx`

**Update Dashboard Sidebars**:

**Buyer Dashboard Nav**:

```typescript
<nav className="dashboard-nav">
  {/* ... existing nav items */}
  <button
    onClick={() => setActiveView('settings')}
    className={activeView === 'settings' ? 'active' : ''}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      padding: '12px 16px',
      borderRadius: '10px',
      background: activeView === 'settings' ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
      color: activeView === 'settings' ? '#3b82f6' : '#94A3B8',
      fontWeight: activeView === 'settings' ? 700 : 600,
      cursor: 'pointer'
    }}
  >
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3"/>
      <path d="M12 1v6m0 6v6m9-9h-6m-6 0H3"/>
    </svg>
    Settings
  </button>
</nav>
```

_Repeat for Agent, Officer, and Admin dashboards._

**Main Content Area Routing**:

```typescript
{activeView === 'settings' && <SettingsPage />}
```

### Phase 5: Testing and QA

1. Write unit tests for validation logic
2. Write integration tests for API interactions
3. Manual testing across all user roles
4. Edge case testing (expired tokens, network failures, etc.)
5. Cross-browser testing (Chrome, Firefox, Safari)
6. Mobile responsiveness testing

---

## Security Considerations

### Password Security

1. **Current Password Verification**: Backend must verify `current_password` before allowing change
2. **Password Hashing**: Use Django's `set_password()` method (bcrypt hashing)
3. **No Plain Text Storage**: Never log or store passwords in plain text
4. **Client-Side Clearing**: Clear password fields from state after successful change

### Token Management

1. **Secure Storage**: Token stored in `localStorage` (acceptable for demo, consider `httpOnly` cookies for production)
2. **Token Validation**: All Settings API calls include `Authorization: Bearer {token}`
3. **Token Expiry Handling**: 401 responses trigger logout and redirect
4. **Token Rotation**: Consider implementing refresh tokens for long sessions (future enhancement)

### Input Validation

1. **Client-Side**: Prevent common issues (max lengths, required fields)
2. **Server-Side**: Django serializers validate all inputs
3. **SQL Injection Prevention**: Django ORM protects against SQL injection
4. **XSS Prevention**: React escapes JSX content by default

### CORS and CSRF

1. **CORS**: Backend configured to allow frontend origin (port 5173 dev, production domain)
2. **CSRF**: Token-based auth bypasses CSRF checks (no session cookies)
3. **Content-Type**: All POST/PATCH requests use `Content-Type: application/json`

---

## Performance Considerations

### Lazy Loading

- Settings page only loads when user clicks Settings nav item
- No performance impact on initial dashboard load

### API Optimization

- **Batch Updates**: Personal info section sends only modified fields in PATCH request
- **Debouncing**: Consider debouncing location search suggestions (if autocomplete added)
- **Caching**: Consider caching agent profile status (read-only data)

### Bundle Size

- No additional dependencies required
- Inline styles avoid CSS bundle bloat
- Component lives in existing App.tsx (no code splitting needed)

---

## Accessibility

### Keyboard Navigation

- All form inputs accessible via Tab key
- Submit buttons trigger on Enter key
- Focus management: after submit, focus returns to first field or notification

### Screen Readers

- All form fields have associated `<label>` elements
- Error messages announced via ARIA live regions
- Status badges include `aria-label` for context

**Example**:

```typescript
<label htmlFor="firstName">First Name *</label>
<input
  id="firstName"
  type="text"
  aria-required="true"
  aria-invalid={!!errors.firstName}
  aria-describedby={errors.firstName ? 'firstName-error' : undefined}
/>
{errors.firstName && (
  <span id="firstName-error" role="alert" style={{ color: '#EF4444' }}>
    {errors.firstName}
  </span>
)}
```

### Color Contrast

- All text meets WCAG AA standards (4.5:1 contrast ratio)
- Error messages: `#EF4444` on dark background
- Success messages: `#22C55E` on dark background
- Form inputs: `#F8FAFC` text on `#161F2E` background

### Focus Indicators

- All interactive elements have visible focus outlines
- Blue accent color for focus states: `#3b82f6`

---

## Future Enhancements

### Profile Picture Upload

- Add `profilePicture` field to User model
- File upload input in PersonalInfoSection
- Image preview before save
- Integrate with cloud storage (AWS S3, Cloudinary)

### Two-Factor Authentication

- Add 2FA toggle in SecuritySection (new section)
- SMS or authenticator app options
- Backup codes for account recovery

### Activity Log

- Display recent account activity (logins, profile changes, password changes)
- "Activity" tab in Settings page
- API endpoint: `GET /api/auth/activity-log/`

### Email Notifications

- Email confirmation for password changes
- Email notification for profile updates
- Preferences section to toggle notification types

### Dark/Light Mode Toggle

- Theme preference setting
- CSS variable overrides for light mode
- Persist preference in `localStorage`

---

## Dependencies

### Frontend

- **React**: 18.x (existing)
- **TypeScript**: 5.x (existing)
- **No new dependencies required**

### Backend

- **Django**: 4.x (existing)
- **Django REST Framework**: 3.x (existing)
- **djangorestframework-authtoken**: (existing, for token auth)
- **No new dependencies required**

---

## Deployment Notes

### Database Migrations

No schema changes required. All necessary fields already exist in `User` and `AgentProfile` models.

### Environment Variables

No new environment variables required.

### Static Assets

No new static assets required. All icons use inline SVG.

### Backend Deployment

1. Deploy updated `api/views.py` with `ChangePasswordView`
2. Deploy updated `api/urls.py` with new route
3. No database migrations needed
4. Restart Django server

### Frontend Deployment

1. Deploy updated `src/api.ts` with `changePassword` method
2. Deploy updated `src/App.tsx` with `SettingsPage` component
3. Rebuild frontend bundle: `npm run build`
4. Deploy dist/ folder to production server

---

## Conclusion

This design document provides a comprehensive blueprint for implementing the User Settings Page feature. The design prioritizes consistency with existing patterns, security best practices, and role-aware functionality. By leveraging the existing component architecture, styling conventions, and API patterns, the implementation will integrate seamlessly into the Landevo platform while providing a robust, user-friendly settings experience for all user roles.
