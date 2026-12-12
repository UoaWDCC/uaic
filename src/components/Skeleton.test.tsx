import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import Skeleton from "./Skeleton";

describe("Skeleton", () => {
  it("applies sizing and shape classes and hides the placeholder from assistive tech", () => {
    render(
      <Skeleton
        aria-hidden={false}
        className="h-6 w-40 rounded-full"
        data-testid="skeleton"
        id="loading-title"
      />,
    );

    const skeleton = screen.getByTestId("skeleton");
    expect(skeleton).toHaveAttribute("aria-hidden", "true");
    expect(skeleton).toHaveAttribute("id", "loading-title");
    expect(skeleton).toHaveClass("h-6", "w-40", "rounded-full");
    expect(skeleton).toHaveClass("animate-shimmer", "motion-reduce:animate-none");
  });
});
