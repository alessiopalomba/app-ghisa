import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { addDays, dayKey } from "../model/calendar";
import { clearWorkouts, saveFinished } from "../offline/workoutStore";
import { TodayPlan } from "./TodayPlan";

const today = dayKey(new Date());

afterEach(() => {
  clearWorkouts();
  vi.unstubAllGlobals();
});

it("is not left empty right after a workout outside the plan of the day", async () => {
  const planned = {
    date: addDays(today, 2),
    session: {
      id: "s-1",
      weekday: null,
      time: "18:00:00",
      kind: "ROUTINE",
      routineId: "r-2",
    },
    title: "Tirata",
    status: "PENDING",
    movedTo: null,
    recovery: false,
    recoverOn: null,
    recover: null,
    movedFrom: null,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ today, items: [planned] })),
      ),
    ),
  );
  saveFinished({ id: "w-1", day: today, sets: 6, exercises: 2 }, null);
  render(
    <MemoryRouter>
      <TodayPlan />
    </MemoryRouter>,
  );

  expect(await screen.findByText("Per oggi hai finito.")).toBeInTheDocument();
});
