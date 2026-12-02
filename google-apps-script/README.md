# Inquiry form → Google Sheet

Every inquiry submitted on the website is added as a row to a Google Sheet. No email notifications are sent.

## One-time setup (about 10 minutes)

1. **Create the sheet.** In Google Drive, create a new Google Sheet, for example "Acamad Inquiries".
2. **Add the script.** In the sheet, open **Extensions → Apps Script**. Delete the sample code, paste in everything from `inquiries.gs`, and save.
3. **Deploy it as a web app.** Click **Deploy → New deployment**, choose the type **Web app**, and set:
   - **Execute as:** Me
   - **Who has access:** Anyone

   Click **Deploy** and approve the permissions Google asks for. The script can only write to this one sheet.
4. **Copy the web app URL.** It ends in `/exec`.
5. **Connect the website.** In `script.js`, paste the URL into this line:
   ```js
   const INQUIRY_ENDPOINT = 'https://script.google.com/macros/s/XXXX/exec';
   ```
6. **Test it.** Submit the form once on the site. A new **Inquiries** tab appears in the sheet, with headers and your row.

"Anyone" access is required so that website visitors can submit the form without signing in to Google. Visitors can only add rows. They cannot read the sheet.

## Changing the script later

After editing the code, go to **Deploy → Manage deployments**, click the pencil icon on the existing deployment, choose **Version: New version**, and deploy. Updating the existing deployment keeps the same URL, so `script.js` doesn't need to change. A brand-new deployment gets a new URL.

## Columns

Received · Full Name · Email Address · Contact Number · Organization / Company · Position / Role · Topic · What they are looking for · Challenges / Needs · Preferred Consultation Date · Preferred Consultation Mode · How they heard about Acamad · Additional Notes · Submitted From

Submissions that fill in the hidden spam-trap field are dropped without being saved.
