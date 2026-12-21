import { Component, Suspense, type ReactNode } from "react";
import { Button, Paper, Portal, Text } from "@mantine/core";

type Props = {
  name: string;
  children: ReactNode;
  // Dialogs stay mounted after first use for Mantine's exit transition and focus restoration.
  opened?: boolean;
  onClose?: () => void;
};

/** Keep the map usable if a cached page references a chunk from an older deployment. */
export class DeferredPanel extends Component<Props> {
  state = { failed: false, mounted: false };

  static getDerivedStateFromProps({ opened }: Props) {
    return opened ? { mounted: true } : null;
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  private message(failed: boolean) {
    const { name, onClose } = this.props;
    const content = (
      <Paper
        role={failed ? "alert" : "status"}
        p="sm"
        shadow="sm"
        withBorder
        style={onClose ? {
          position: "fixed",
          top: "var(--mantine-spacing-md)",
          left: "var(--mantine-spacing-md)",
          zIndex: "var(--mantine-z-index-modal)"
        } : undefined}
      >
        <Text size="sm">
          {failed ? `Could not load ${name}. Reload the page to try again.` : `Loading ${name}…`}
        </Text>
        {failed && onClose && <Button size="xs" mt="xs" onClick={onClose}>Dismiss</Button>}
      </Paper>
    );
    return onClose ? <Portal>{content}</Portal> : content;
  }

  render() {
    if (this.props.opened === false && (!this.state.mounted || this.state.failed)) return null;
    if (this.state.failed) return this.message(true);
    return (
      <Suspense fallback={this.props.opened === false ? null : this.message(false)}>
        {this.props.children}
      </Suspense>
    );
  }
}
