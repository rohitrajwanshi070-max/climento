import { describe, expect, it } from "vitest";
import {
  displaySupportTicketSubject,
  isPaidCancellationTicket,
} from "@/lib/support-ticket-labels";

describe("support ticket labels", () => {
  it("recognises paid cancellation reviews using the internal ticket prefix", () => {
    expect(isPaidCancellationTicket("[PAID CANCELLATION] Please cancel my booking")).toBe(true);
    expect(isPaidCancellationTicket("Please cancel my booking")).toBe(false);
    expect(isPaidCancellationTicket("paid cancellation request")).toBe(false);
  });

  it("removes the internal prefix from the customer-facing subject", () => {
    expect(displaySupportTicketSubject("[PAID CANCELLATION] Please cancel my booking"))
      .toBe("Please cancel my booking");
    expect(displaySupportTicketSubject("My booking question")).toBe("My booking question");
  });
});
