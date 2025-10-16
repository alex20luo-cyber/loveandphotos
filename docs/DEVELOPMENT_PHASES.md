# Development Phases - Love and Photos Platform

## Phase 1: Foundation & Core Infrastructure (Week 1)
**Duration**: 7 days  
**Goal**: Establish solid foundation with core systems

### Deliverables:
1. **Internal Chat System** (Hosted on Site)
   - Secure chat for clients and talent with role-based access control
   - Visible 30 days before wedding, automatically hidden before that
   - All messages stored in database with timestamp, sender ID, and message type
   - Notifications for both parties via email and portal alert
   - Support message threading and simple attachments (images, PDFs)
   - Message search/filter feature in admin for monitoring

2. **Track/Confirm Talent-to-Client Reach-Out**
   - Record timestamp and method of first contact
   - Display status (pending, completed) in admin dashboard
   - Send automated reminders if talent hasn't reached out within set timeframe
   - Include reporting options to track compliance by talent or event type
   - Store historical contact logs for auditing

3. **Admin Tools (Simple Back-End Dashboard)**
   - Talent Coordinator can delete or blacklist talent profiles easily
   - Send site-wide messages/banners visible in talent portal
   - Assign or remove "Love & Photos Choice" label per profile
   - Manually assign talent to an event
   - View chats between Talent and Client
   - Dashboard shows flagged accounts with issue details for review
   - Include basic analytics: number of blacklisted profiles, messages sent, and label assignments
   - Ensure user-friendly interface with minimal training required

4. **Auto-Apply Travel Fees (Distance from Local Talent Area)**
   - Calculate distance from nearest local talent area based on event city/state
   - Automatically apply travel fee if distance exceeds 60 miles
   - Display travel fee adjustment to client in real-time
   - Include logs of distance calculation and fee applied for reporting
   - Notify client before booking of travel fee so they can prepare accordingly

### Technical Tasks:
- Set up database schema for users, events, messages, payments
- Implement JWT authentication with role-based access control
- Create real-time chat system with Socket.io
- Integrate Google Maps API for distance calculations
- Build admin dashboard with CRUD operations
- Set up email notification system

## Phase 2: Client-Talent Interactions (Week 2)
**Duration**: 7 days  
**Goal**: Enable seamless client-talent communication and booking management

### Deliverables:
1. **Allow Clients to Edit Questionnaires (With Restrictions)**
   - Editable fields: schedule, shot list, and contact info
   - Locked fields: wedding date, city, state
   - Notify assigned talent and admin immediately after any changes
   - Log each edit with timestamp and user ID for tracking
   - Include versioning so previous questionnaire data can be accessed if needed

2. **Client Package Adjustments (Upgrades Only)**
   - Allow clients to add hours, purchase add-ons, and pay off balances early
   - Restrictions: cannot reduce hours, purchase a date change add-on, or add a second photographer within 2 weeks of the wedding
   - Automatically update invoices and payment schedules
   - Notify Talent and internal team of all changes, including details, old values, and timestamps via email and portal notification
   - Log all changes and notifications in the database for record keeping

3. **Auto-Apply Mileage Fees (Ceremony vs. Reception)**
   - Calculate distance between venues using client-provided addresses on questionnaire
   - Apply and auto-bill predefined mileage fee if distance exceeds 20 miles
   - Display fee in client invoice and admin dashboard
   - Store calculation details for transparency and audit purposes
   - Trigger notifications to admin and talent when fee is applied

4. **Auto-Reminder for Talent to Upload All Images**
   - Trigger reminders when event is marked complete and uploads are incomplete
   - Email and dashboard notifications until all files are uploaded
   - Track reminder attempts in database
   - Include a countdown or progress tracker visible to talent
   - Option to escalate reminders to admin if deadlines are missed

5. **Block Bookings Within 10 Days of Wedding**
   - Prevent clients from booking weddings less than 10 days away
   - Display a clear, friendly message explaining minimum booking window
   - Log blocked booking attempts in admin dashboard
   - Provide internal override option for exceptional cases
   - Track number of attempts for future policy review

### Technical Tasks:
- Implement questionnaire management system with field restrictions
- Create package adjustment engine with business rule enforcement
- Build mileage fee automation system
- Develop upload reminder and tracking system
- Add booking validation with 10-day minimum window
- Enhance admin dashboard with new features

## Phase 3: Ratings, Reviews & Workflow Automation (Week 3)
**Duration**: 7 days  
**Goal**: Implement rating system and automated workflows

### Deliverables:
1. **Talent Rating System and Workflow Automation**
   - Automatically invite clients via email and portal to rate talent 1–5, leave a review, and upload a wedding photo
   - Display each talent's average rating on their profile
   - Ratings update talent profiles and visibility:
     - Average rating 3.8 or below → talent is blacklisted and removed from public
   - Individual reviews:
     - 4.0 or higher → publicly displayed on talent's profile
     - 3.9 or lower → not publicly shown
   - Track number of reviews per talent and the date of each review
   - Admin can moderate reviews before public posting
   - Trigger automated workflows when a review is submitted:
     - Positive review (4–5 stars): send thank-you email, display portal banner, include links to Yelp, Google, and The Knot, log activity
     - Negative review (3.9 or below): do not send public review links, trigger free-gift message, log review, and notify support
   - Track all review responses and follow-ups
   - Maintain separate logs for analytics, trend reporting, and audit purposes

2. **Post-Wedding Tipping Prompt**
   - Prompt clients via email and portal to tip their photographer post event
   - Process as a separate Stripe transaction (or via Talent's Venmo/Paypal etc…?)
   - Talent receives 100% of tip
   - Track tip amounts per talent and per event (not possible if using talent's Venmo/Paypal)

### Technical Tasks:
- Build rating and review collection system
- Implement automated workflow engine
- Create review moderation tools for admins
- Integrate tipping system with Stripe
- Develop analytics and reporting features
- Set up automated email campaigns

## Phase 4: Advanced Features & Marketing (Week 4)
**Duration**: 7 days  
**Goal**: Complete platform with marketing and advanced features

### Deliverables:
1. **Separate Photographer & Videographer Accounts**
   - Distinguish roles on front-end and back-end
   - Allow clients to filter searches by role
   - Prevent mixed listings and misclassification
   - Store role data in database for reporting and filtering

2. **Videographer Gear List + Drone Label**
   - Videographers can list gear and check "Drone Available"
   - Automatically add "Drone Available" label on public profile
   - Track gear entries for internal records

3. **Referral System (Rebuild)**
   - Client enters friend's email → system sends referral invite
   - Track referral status and conversions in CRM
   - Log referral source for analytics
   - Include opt-out management for email communications

4. **Pop-Up Survey on Site**
   - Display survey asking: "What's most important when booking?"
     - A: Portfolio
     - B: Low Pricing
     - C: Great Reviews
   - Save responses to analytics for marketing insights
   - Include logic to show survey only once per visitor/session
   - Allow export of results for reporting

### Technical Tasks:
- Implement role-based profile system
- Create gear management system
- Build referral tracking system
- Develop survey and analytics system
- Enhance marketing tools and features
- Complete admin dashboard with all features

## Phase 5: Deferred Features (Month 3)
**Duration**: 2 weeks  
**Goal**: Implement advanced features and optimizations

### Deliverables:
1. **Handle Multi-Talent (2 Photographer) Jobs**
   - Only release payment when each photographer's upload is approved
   - Keep project open until both complete uploads
   - Notify admin and talent of partial completions or issues
   - Track upload status for reporting and payment audit purposes
   - Include error handling if one photographer fails to upload on time

2. **IP Recognition for Blacklisted Talent**
   - Detect repeat sign-ups from blacklisted IPs
   - Block account creation and log attempts
   - Notify admin of blocked attempts
   - Optionally, trigger additional review for suspicious patterns

3. **Chat Enhancement (Notifications & Attachments)**
   - Display unread badges and real-time alerts
   - Allow attachments (images, PDFs) with size limits and virus scanning
   - Provide a simple attachment preview in chat interface
   - Admin can monitor chat activity and flagged content
   - Log all chat messages and attachments for auditing

4. **AI Talent Vetting System**
   - Automatically scan uploaded portfolio images for stock or stolen content
   - Use AI or reverse image search API
   - Flag suspicious profiles for manual review
   - Log results with timestamps and flagged images
   - Provide admin interface to review and resolve flagged profiles

### Technical Tasks:
- Implement multi-talent job handling
- Add IP-based blacklisting system
- Enhance chat system with advanced features
- Integrate AI-powered content verification
- Optimize performance and scalability
- Complete comprehensive testing and QA

## Success Metrics
- **Week 1**: Core systems operational, admin dashboard functional
- **Week 2**: Client-talent interactions smooth, automated fees working
- **Week 3**: Rating system active, automated workflows functioning
- **Week 4**: Full platform feature-complete, marketing tools active
- **Month 3**: Advanced features implemented, platform optimized
