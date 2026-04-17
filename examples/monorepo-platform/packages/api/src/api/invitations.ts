export async function resendInvitation(invitationId: string, tenantId: string) {
  return { invitationId, tenantId, resent: true };
}
