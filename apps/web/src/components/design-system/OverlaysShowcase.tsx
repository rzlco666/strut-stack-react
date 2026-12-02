import { FileText, Gear, Layers, TrashBin } from "@gravity-ui/icons";
import {
  AlertDialog,
  Badge,
  Button,
  Card,
  CardContent,
  CommandPalette,
  ContextMenu,
  Dialog,
  Drawer,
  type DrawerSide,
  DropdownMenu,
  FormField,
  HoverCard,
  Input,
  Modal,
  Popover,
  ScrollArea,
  SegmentedControl,
  Sheet,
  SquircleIcon,
  Tooltip,
  useToast,
} from "@strut/ui-web";
import { useState } from "react";

export function OverlaysShowcase() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSide, setDrawerSide] = useState<DrawerSide>("bottom");

  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            Modal
          </Button>
          <Button variant="accent" onClick={() => setDrawerOpen(true)}>
            Drawer ({drawerSide})
          </Button>
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            Dialog
          </Button>
          <Button variant="destructive" onClick={() => setAlertOpen(true)}>
            AlertDialog
          </Button>
          <Button variant="secondary" onClick={() => setSheetOpen(true)}>
            Floating Sheet
          </Button>
          <Button variant="secondary" onClick={() => setPaletteOpen(true)}>
            CommandPalette
          </Button>
          <Popover
            trigger={<Button variant="secondary">Popover</Button>}
            className="w-64"
          >
            <p className="text-body font-medium text-text-primary">
              Solid architectural popover
            </p>
            <p className="mt-1 text-meta text-text-muted">
              Crisp border, zero muddy blur.
            </p>
          </Popover>
          <DropdownMenu
            trigger={<Button variant="secondary">DropdownMenu</Button>}
            items={[
              {
                id: "settings",
                label: "Workspace settings",
                icon: <Gear className="h-3.5 w-3.5" />,
                shortcut: "⌘,",
                onSelect: () => {},
              },
              {
                id: "delete",
                label: "Revoke access",
                icon: <TrashBin className="h-3.5 w-3.5" />,
                separatorBefore: true,
                destructive: true,
                onSelect: () => setAlertOpen(true),
              },
            ]}
          />
          <HoverCard trigger={<Button variant="ghost">HoverCard</Button>}>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-text-primary">
                  Aria Vance
                </span>
                <Badge tone="success" dot>
                  Active
                </Badge>
              </div>
              <p className="font-mono text-meta text-text-muted">
                aria.vance@strut.dev
              </p>
            </div>
          </HoverCard>
          <Tooltip content="Precision tooltip">
            <Button variant="ghost">Tooltip</Button>
          </Tooltip>
          <SegmentedControl
            value={drawerSide}
            onChange={setDrawerSide}
            options={[
              { value: "bottom", label: "Bottom" },
              { value: "left", label: "Left" },
              { value: "right", label: "Right" },
              { value: "top", label: "Top" },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast({
                title: "Changes saved",
                description: "Workspace configuration updated.",
                tone: "success",
              })
            }
          >
            Toast success
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast({
                title: "Rate limit warning",
                description: "Approaching 90% of hourly quota.",
                tone: "warning",
              })
            }
          >
            Toast warning
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast({
                title: "Delivery failed",
                description: "Webhook endpoint returned HTTP 502.",
                tone: "destructive",
              })
            }
          >
            Toast error
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          <ContextMenu
            items={[
              {
                id: "copy",
                label: "Copy resource ID",
                icon: <FileText className="h-3.5 w-3.5" />,
                onSelect: () => {},
              },
              {
                id: "delete",
                label: "Delete",
                icon: <TrashBin className="h-3.5 w-3.5" />,
                destructive: true,
                separatorBefore: true,
                onSelect: () => setAlertOpen(true),
              },
            ]}
          >
            <div className="flex h-24 items-center justify-center rounded-card border border-dashed border-border-strong bg-field text-meta text-text-muted select-none">
              Right-click here for ContextMenu
            </div>
          </ContextMenu>

          <ScrollArea className="h-24 rounded-card border border-border-hairline bg-field p-3">
            <div className="space-y-1.5 text-meta text-text-secondary">
              {["e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8"].map((id, i) => (
                <p key={id} className="font-mono">
                  audit.event.{i + 1} · 200 OK · 11ms
                </p>
              ))}
            </div>
          </ScrollArea>
        </div>
      </CardContent>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Create API token"
        description="Solid architectural modal with pinned footer."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setDialogOpen(false)}>Create</Button>
          </>
        }
      >
        <FormField label="Token label" htmlFor="ds-tok">
          <Input id="ds-tok" placeholder="CI/CD Deploy Key" />
        </FormField>
      </Dialog>

      <AlertDialog
        open={alertOpen}
        onOpenChange={setAlertOpen}
        title="Delete workspace"
        description="This permanently removes all records and webhook logs."
        confirmPhrase="DELETE"
        confirmLabel="Delete workspace"
        onConfirm={() => setAlertOpen(false)}
      />

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Floating inset sheet"
        description="12px inset with padded scroll area (0 focus clipping)."
        footer={
          <>
            <Button variant="secondary" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setSheetOpen(false)}>Save</Button>
          </>
        }
      >
        <FormField label="Record title" htmlFor="ds-sheet-input">
          <Input id="ds-sheet-input" placeholder="Focus me to verify 0 clip" />
        </FormField>
      </Sheet>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Liquid Glass Modal"
        description="Centered modal with icon badge and glass surface."
        glass
        icon={
          <SquircleIcon tone="indigo" size="sm">
            <Layers className="h-3.5 w-3.5" />
          </SquircleIcon>
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Close
            </Button>
            <Button onClick={() => setModalOpen(false)}>Confirm</Button>
          </>
        }
      >
        <p className="text-body text-text-secondary">
          Supports sm, md, lg, xl, and fullscreen sizes with LazyMotion spring
          entrance.
        </p>
      </Modal>

      <Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        side={drawerSide}
        glass
        title={`Drawer (${drawerSide})`}
        description="Multi-directional slide drawer with tactile drag handle."
        footer={<Button onClick={() => setDrawerOpen(false)}>Done</Button>}
      >
        <p className="text-body text-text-secondary">
          Switch between Bottom, Left, Right, and Top sides from the segmented
          control.
        </p>
      </Drawer>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        disableGlobalShortcut
        items={[
          {
            id: "1",
            label: "Overview",
            group: "Navigation",
            shortcut: "G O",
            onSelect: () => {},
          },
          {
            id: "2",
            label: "Records",
            group: "Navigation",
            shortcut: "G R",
            onSelect: () => {},
          },
        ]}
      />
    </Card>
  );
}
