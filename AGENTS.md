# Architecture
- Keep daily logs in the existing local storage layer until cloud persistence is explicitly implemented; Cloud activation alone does not migrate data.
- Muscle suggestions use a public, validated server function and server-only AI Gateway Responses helpers; this preserves no-login access and keeps credentials and prompts off the browser.
- Map suggested areas to the shared muscle catalog and save only explicitly reviewed intensity values; AI output never writes a log directly.
- Use the shared IntensityPicker for manual and suggested symptoms so new choices start unselected and remain mutually exclusive.
- Symptom trend charts derive counts and mean intensity from stored daily logs; missing days and symptom-free intensity remain null to avoid inventing observations.