import type { Command } from "commander";
import { CommandHeading, type CommandHeadingValue } from "./types.js";

export function addGroupedCommand(
  parent: Command,
  heading: CommandHeadingValue,
  nameAndArgs: string,
  description: string
): Command {
  parent.commandsGroup(heading);
  const sub = parent.command(nameAndArgs).description(description);
  sub.helpGroup(heading);
  return sub;
}

export function addViewCommand(
  parent: Command,
  nameAndArgs: string,
  description: string
): Command {
  return addGroupedCommand(parent, CommandHeading.VIEW, nameAndArgs, description);
}

export function addAuthorCommand(
  parent: Command,
  nameAndArgs: string,
  description: string
): Command {
  return addGroupedCommand(parent, CommandHeading.AUTHOR, nameAndArgs, description);
}

export function addReportCommand(
  parent: Command,
  nameAndArgs: string,
  description: string
): Command {
  return addGroupedCommand(parent, CommandHeading.REPORT, nameAndArgs, description);
}

export function addLifecycleCommand(
  parent: Command,
  nameAndArgs: string,
  description: string
): Command {
  return addGroupedCommand(
    parent,
    CommandHeading.LIFECYCLE,
    nameAndArgs,
    description
  );
}
