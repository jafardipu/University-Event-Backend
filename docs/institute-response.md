# Response to Institute Feedback – University Event System Handover

Dear Sir/Madam,

Thank you for your feedback. All activities that do not depend on the Institute's infrastructure or accounts are now complete, and the updated source code is shared with this reply. Our response to each point is below.

## 1. Security issues

We have completed a security review of the system and resolved the following:

- Personal records, attendance statistics and check-in data can only be accessed by signed-in, authorised staff or administrators.
- A password reset now requires the one-time code sent by email, and each code can be used only once.
- One-time codes are generated securely, expire after 3 minutes, are blocked after 5 wrong attempts, and are never returned by the system.
- Password data and one-time codes are never included in any system response.
- Users can only edit their own permitted profile details. They cannot change their role, seat or check-in status.
- Removed accounts lose access immediately, and role changes take effect immediately.
- Repeated login and code attempts are limited, and login errors no longer reveal whether an account exists.
- Browser access to the system is restricted to approved dashboard addresses, security headers are enabled, and error messages no longer reveal technical details.
- No passwords or keys are stored in the source code. All settings are kept in a separate configuration file, and a documented template is provided.

If your assessment lists any item not covered above, please let us know and we will address it.

## 2. Mobile application issues

We have resolved the following issues:

- Notifications not loading for students and faculty.
- Sessions expiring in the app.
- Announcements failing to send to large numbers of devices.
- Staff accounts not being created or not able to log in.
- Email delivery settings for one-time codes.
- Unclear messages when scanning invalid QR codes.

The fixes are included in the updated source code shared with this reply. All main features (registration, login, home screen, announcements, notifications, QR check-in, profile and account deletion) will be demonstrated working during the technical walkthrough.

## 3. Updated source code

The updated source code for the backend, admin dashboard and mobile application is shared with this reply. It builds and runs without any of the company's private files or accounts. Every environment setting (database, email, file storage, notifications) is set in one configuration file, and the included guide documents it.

## 4. Hosting and infrastructure requirements

This list replaces the requirements in the earlier documents. The Institute provides these resources and their credentials for deployment.

| Component | Requirement |
| --- | --- |
| Application server | Linux (Ubuntu 22.04/24.04 LTS); recommended starting size 2 vCPU, 4 GB RAM, 40 GB disk; Node.js 20/22/24 LTS; nginx with an HTTPS certificate |
| Database | MongoDB 6.0 or newer (self-hosted or MongoDB Atlas), with daily backups; not publicly accessible |
| File storage | One AWS S3 bucket, with an access key limited to that bucket |
| Email | SMTP account and sender address for one-time codes |
| Push notifications | Firebase project owned by the Institute |
| Domains | API address (e.g. api.yourdomain) and dashboard address (e.g. admin.yourdomain) |
| Dashboard hosting | Can run on the same application server through nginx |
| Mobile publishing | Apple Developer Program account and Google Play Console account in the Institute's name |

Components named in some earlier documents (Redis, a separate real-time/socket server, payment services) are not used by the current system and are not required.

## 5. Transfer of ownership

Deployment and handover are completed within 3–4 days of the Institute providing the deployment credentials. All resources are handed over to the Institute.

1. **Credentials:** the Institute prepares the environment and accounts listed in point 4 and provides the deployment credentials.
2. **Deployment:** we deploy the backend and admin dashboard to the Institute's environment.
3. **Data:** we export the existing database and uploaded files and restore them into the Institute's environment, then verify record counts together with your team. Transfers are encrypted, because the data includes personal information.
4. **Mobile applications:** we release an update connected to the Institute's server and Firebase project, and transfer the apps to the Institute's Apple and Google accounts using each store's official transfer process.
5. **Handover:** all resources (source code repositories, data, applications and accounts) are handed over to the Institute. After that, the Institute replaces all passwords and keys with new ones, the company's access is removed, and we confirm this in writing.

## 6. Technical walkthrough

We would be glad to arrange a walkthrough of about 2 hours at a time convenient for your team. Agenda:

- System architecture.
- Code structure.
- Building the system on a clean machine from the delivered files.
- Configuration and deployment.
- Live demonstration of the main features.
- Backup and restore.
- Questions.

## 7. Status of handover requirements

Every item that depends only on the company is completed; the remaining items start once the Institute provides the deployment credentials.

| Item | Status | Responsible | Expected completion |
| --- | --- | --- | --- |
| Security fixes | Completed | Company | Completed |
| Mobile application fixes | Completed | Company | Completed |
| Updated source code (shared with this reply) | Completed | Company | Completed |
| Build and deployment documentation (included in source code) | Completed | Company | Completed |
| Consolidated infrastructure requirements (point 4) | Completed | Company | Completed |
| Hosting environment, accounts and deployment credentials | Pending | Institute | At the Institute's convenience |
| Deployment to the Institute's environment | Pending | Company | Within 3–4 days of receiving credentials |
| Data migration and verification | Pending | Company, with the Institute | Within 3–4 days of receiving credentials |
| Mobile app update and store transfer | Pending | Company, with the Institute | Within 3–4 days of receiving credentials (store transfer timing depends on Apple/Google review) |
| Technical walkthrough | To be scheduled | Company and Institute | At the Institute's convenience |
| Handover of all resources and access removal | Pending | Company and Institute | On completion of deployment |

Once the Institute provides the deployment credentials, we will complete deployment, data migration and handover within 3–4 days.

Best regards,

Development Team
