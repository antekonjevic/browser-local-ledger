<script setup></script>

<template>
  <article class="bg-white border border-gray-200 rounded-lg p-6 text-sm text-gray-700 leading-relaxed">
    <section>
      <p>
        A simple tracker for your day-to-day income and expenses. Everything stays on this device. There is no account, no sign-in, and nothing is sent to any server.
      </p>
    </section>

    <section class="mt-6">
      <h2 class="text-base font-semibold text-gray-900">What you can do</h2>
      <ul class="mt-3 space-y-2 list-disc pl-5">
        <li>
          <strong>Add transactions.</strong> Record an income or expense with a date, amount, and a short description.
        </li>
        <li>
          <strong>Edit or delete.</strong> Every row has its own buttons. Deletes ask for confirmation.
        </li>
        <li>
          <strong>Filter.</strong> Pick a date range and optionally restrict the list to income only or expense only.
        </li>
        <li>
          <strong>Group.</strong> Switch between Day, Month, or Year to see subtotals at different scales.
        </li>
        <li>
          <strong>See the totals.</strong> The cards at the top show Income, Expense, Balance, and Average expense per day for the selected date range and type.
        </li>
        <li>
          <strong>Pick a currency.</strong> The selector in the header changes which symbol amounts are shown with. It is display only: it never converts an amount, and it does not change what Export writes to the file.
        </li>
        <li>
          <strong>Export.</strong> Download everything as a JSON or CSV file. These files are your backup.
        </li>
        <li>
          <strong>Import.</strong> Load a previously exported file. This replaces everything currently in the app, so you are asked to confirm first.
        </li>
      </ul>
    </section>

    <section class="mt-6">
      <h2 class="text-base font-semibold text-gray-900">Where your data lives</h2>
      <p class="mt-3">
        Your transactions are saved inside this browser, on this device. Nothing is uploaded anywhere.
      </p>
      <ul class="mt-3 space-y-1 list-disc pl-5">
        <li>It works offline once you have opened it one time.</li>
        <li>It is private. No one else can see it.</li>
        <li>It does not sync to your other devices or to a different browser.</li>
        <li>Clearing this browser's site data will delete everything.</li>
        <li>Safari may delete your data if you do not open the app for a long time, so export a copy regularly.</li>
        <li>Private or incognito windows do not remember anything after you close them.</li>
      </ul>
    </section>

    <section class="mt-6">
      <h2 class="text-base font-semibold text-gray-900">Keeping a backup</h2>
      <p class="mt-3">
        Because the data lives only here, the Export buttons are how you keep it safe. Export to JSON every so often and save the file somewhere you trust, like a cloud drive or a regular folder. If anything happens to this browser, open the app on the new one and use Import to load the file back.
      </p>
    </section>

    <section class="mt-6">
      <h2 class="text-base font-semibold text-gray-900">Tips</h2>
      <ul class="mt-3 space-y-1 list-disc pl-5">
        <li>Bookmark the page so it is easy to come back to.</li>
        <li>On a phone, use "Add to Home Screen" (or "Install app") to open it like a regular app, with or without a connection.</li>
        <li>Always use the same browser on the same device, or your data will look like it disappeared (it is just on the other browser).</li>
        <li>On iPhone and iPad, the Home Screen app keeps its data separately from Safari. Pick one, or move your data across with Export and Import.</li>
        <li>When a new version is available, a notice at the bottom of the page offers to reload. Your data is not affected.</li>
      </ul>
    </section>
  </article>
</template>
