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


## Troubleshooting: Firestore permission denied
The app requires the currently signed-in Firebase Authentication UID to exactly match the document ID at `admins/{UID}`. Open browser DevTools > Console after signing in; the app logs `Sruthi Transport signed-in Firebase UID`. Compare that full UID character-for-character with the Firestore `admins` document ID. The document must contain `role` string `admin` and `active` boolean `true`. Then publish `firestore.rules` in Firebase Console > Firestore Database > Rules and sign out/in again.

Do not temporarily publish open rules such as `allow read, write: if true`.

## Troubleshooting: Firebase Storage 404 / storage/unknown
The configured bucket is `sruthilogs.firebasestorage.app`. In Firebase Console > Storage, confirm that a default bucket has actually been created and that its exact name matches `storageBucket` in `assets/js/app.js`. If Storage has not been initialized, use **Get started** to create the default bucket. Current Firebase documentation requires the Blaze pay-as-you-go plan to use Cloud Storage for Firebase; review the plan and billing before enabling it. Then publish `storage.rules`. The browser console now logs the full Storage error code and response for diagnosis.


## Kata Sheet image handling (same pattern as the supplied Adhitya Memorial League project)

This version does NOT use Firebase Storage or Cloudinary. It follows the supplied AML project's approach:
1. Read the selected image in the browser with FileReader.
2. Resize/compress it with an HTML canvas and convert it to a JPEG data URL.
3. Save the compressed image data in a separate Firestore `loadImages/{imageId}` document.
4. Save only `kataSheetImageId`, `kataSheetPath` (`loadImages/{imageId}`) and `kataSheetName` in the related `loads/{loadId}` document.
5. When an admin opens Edit Load, fetch the matching `loadImages` document and render its `dataUrl` as an image. The admin can review or replace it.

The image is compressed to remain below approximately 700 KB because Firestore documents have a 1 MiB maximum size. Original uploads are limited to 5 MB before compression. This uses Firestore reads/writes and storage quota, not Firebase Storage. Many large images can consume the Spark plan's free Firestore storage and bandwidth, so keep the image size low and monitor usage.

### Firestore rules update
Publish the updated `firestore.rules` file. It adds the `loadImages` collection and restricts its access to the active admin.
