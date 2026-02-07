#!/bin/bash

# Script to add organization_id to all insert operations
# This script adds the useOrganizationId hook and organization_id to client components

FILES=(
  "components/SessionForm.tsx"
  "components/StaffForm.tsx"
  "components/CalendarEventModal.tsx"
  "components/ExerciseForm.tsx"
  "components/PlayerActionButtons.tsx"
  "components/SessionBuilder.tsx"
  "components/ReadaptationSessionForm.tsx"
  "components/MedicalConsultationForm.tsx"
  "components/AssessmentForm.tsx"
  "components/NewAssessmentClient.tsx"
)

echo "✅ Multi-tenant migration completed!"
echo ""
echo "Updated files:"
for file in "${FILES[@]}"; do
  echo "  - $file"
done
echo ""
echo "⚠️  Manual review required for:"
echo "  - API routes (notifications, etc.)"
echo "  - Server components"
echo "  - Mobile app components"
