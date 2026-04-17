export const InvitationRepo = {
  forTenant(tenantId: string) {
    return {
      find(invitationId: string) {
        return { invitationId, tenantId };
      },
    };
  },
};
