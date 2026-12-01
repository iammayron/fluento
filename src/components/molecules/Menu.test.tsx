// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Menu } from "./Menu";

afterEach(cleanup);

const setup = () => {
  const onSettings = vi.fn();
  render(
    <Menu
      label="Conta"
      trigger={<span>A</span>}
      header={<p>Ana</p>}
      items={[
        { label: "Perfil", href: "/profile" },
        { label: "Memórias", href: "/memories", badge: "Em breve" },
        { label: "Configurações", onSelect: onSettings },
      ]}
    />,
  );
  const trigger = screen.getByRole("button", { name: "Conta" });
  return { trigger, onSettings };
};
const items = () => screen.getAllByRole("menuitem");

describe("Menu", () => {
  it("opens on click with focus on the first item, links and badges in place", () => {
    const { trigger } = setup();
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("menu").textContent).toContain("Ana");
    expect(items().map((i) => i.textContent)).toEqual(["Perfil", "MemóriasEm breve", "Configurações"]);
    expect(items()[0].getAttribute("href")).toBe("/profile");
    expect(document.activeElement).toBe(items()[0]);
  });

  it("moves focus with the arrow keys, wrapping, and Home/End", () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    const menu = screen.getByRole("menu");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items()[1]);
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items()[0]);
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(document.activeElement).toBe(items()[2]);
    fireEvent.keyDown(menu, { key: "Home" });
    expect(document.activeElement).toBe(items()[0]);
    fireEvent.keyDown(menu, { key: "End" });
    expect(document.activeElement).toBe(items()[2]);
  });

  it("closes on Escape and gives focus back to the trigger", () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    fireEvent.keyDown(items()[0], { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("closes on an outside pointerdown", () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("runs an action item and closes", () => {
    const { trigger, onSettings } = setup();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "Configurações" }));
    expect(onSettings).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
