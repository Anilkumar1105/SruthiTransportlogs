# Sruthi Transport Management

A responsive transport accounting dashboard built with Bootstrap 5, vanilla JavaScript, Firebase Authentication and Cloud Firestore.

## Included
- Username-style admin login (username mapped to a Firebase Auth email alias)
- Dashboard with credit, spending, cash flow, load profit, vehicle mix and charts
- Credit entries: Saburi, Suresh Milli, Others
- Spending entries with payment methods
- Own and rented vehicle load forms
- Live load-profit calculation and validation
- Customer-wise and vehicle-wise reports
- Search, date filters, edit/delete and CSV export
- Mobile responsive layout

## 1. Firebase Authentication setup
In Firebase Console > Authentication > Sign-in method, enable **Email/Password**.

Create one admin user:
- Email: use the exact email address you created in Firebase Authentication (for example, `sruthiadmin@gmail.com` if that is the account shown in your Firebase console).
- Password: use the password set for that Firebase Authentication user.

The website login screen accepts the exact Firebase Auth email and password. The password is never stored in this source code.

## 2. Provision the admin UID
After creating the Auth user, copy that user's UID from Firebase Authentication.

In Firestore, create a collection named `admins` and create a document whose document ID is exactly that UID. Add:
```json
{
  "role": "admin",
  "active": true
}
```
The admin document can only be provisioned by a trusted administrator through Firebase Console or Admin SDK. The website does not let users create admin records.

## 3. Firestore setup
Create a Firestore database. Open Rules, replace the rules with the contents of `firestore.rules`, and publish.

The app uses these collections:
- `admins/{uid}`
- `credits/{autoId}`
- `spendings/{autoId}`
- `loads/{autoId}`
- `settings/{id}` (reserved for future settings)

No composite indexes are needed by the current queries.

## 4. Deploy with GitHub + Vercel
1. Create a GitHub repository, for example `sruthi-transport`.
2. Upload the contents of this project folder to the repository root.
3. In Vercel, choose **Add New > Project**, import the GitHub repository.
4. Framework preset: **Other**. Build command: leave empty. Output directory: `.`.
5. Deploy. Every push to the connected branch will trigger a deployment.

This is a static site; no build step is required.

## 5. Important financial definitions
- Credit page = money received, with source Saburi / Suresh Milli / Others.
- Spending page = money paid out.
- Cash flow = total credit entries minus spending entries.
- Load operating profit = sum of load-level profit. It is displayed separately to avoid counting load revenue again as credit.
- Own load profit = (weight × selling per ton) − (weight × buying per ton) − diesel − driver beta − other amount.
- Rent load profit = (weight × selling per ton) − (weight × buying per ton) − vehicle rent.

The load form also captures customer amount received and buying/rent amount paid to calculate indicative customer and supplier balances. These balances are per-load operational tracking fields; they are not automatically added to the credit or spending ledgers. Enter actual cash movements in Credit and Spending separately.

## 6. Security notes
- Firebase web API keys are project identifiers, not database passwords. Never rely on hiding the API key for security.
- Firestore Rules and Firebase Authentication enforce access. Do not publish permissive rules.
- Restrict the API key in Google Cloud Console to the Firebase APIs and authorized website origins where appropriate.
- Keep Firebase Authentication's account recovery and admin access secure.
- For a production system with multiple staff accounts, use Firebase custom claims or an explicit role-management process.
- Do not commit service-account JSON files or private keys to GitHub.
- Test the Firestore rules using the Firebase Rules Playground before entering real financial records.

## 7. Current limitations / next enhancements
- CSV export is included. PDF export, invoice generation, backup automation and multi-admin role management can be added next.
- Data is loaded into the browser for the current admin session. For very large datasets, add pagination and date-bounded Firestore queries.
- Customer/supplier balances are basic load-level estimates; they are not an audited double-entry accounting ledger.


## Load PDF reports by destination and date
The Loads page includes destination, start-date and end-date filters for a PDF report. It exports the matching load records, revenue, expenses, profit and kata-sheet attachment status.

## Mandatory kata sheet image for every load
Both Own Vehicle and Rent Vehicle load forms require a kata sheet image. The image is uploaded to Firebase Storage under `loads/{loadId}/...`; Firestore stores `kataSheetPath`, `kataSheetUrl` and `kataSheetName`. Existing image can be reviewed from the edit form and replaced with a new upload.

### Firebase Storage setup
1. In Firebase Console, open **Storage** and create/enable the default bucket for this project.
2. Open Storage > Rules and publish the contents of `storage.rules`.
3. The app accepts image files up to 10 MB. Storage rules restrict uploads to authenticated active admins.
4. Existing load documents created before this feature will not have a kata sheet. When editing those records, upload an image to complete the record.
