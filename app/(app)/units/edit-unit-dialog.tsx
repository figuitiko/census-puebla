"use client";

import { useActionState, useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateUnit, type ActionState } from "./actions";

const initialState: ActionState = { ok: false };

const FIELDS = [
  { name: "name", label: "Nombre del conjunto", required: true },
  { name: "address", label: "Dirección" },
  { name: "juntaAuxiliar", label: "Junta auxiliar" },
  { name: "colonia", label: "Colonia" },
] as const;

type Props = {
  unitId: string;
  folio: string;
  inScope: boolean;
  complex: { name: string; address: string | null; juntaAuxiliar: string | null; colonia: string | null };
};

export function EditUnitDialog({ unitId, folio, inScope, complex }: Props) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await updateUnit(unitId, prev, formData);
      if (result.ok) {
        toast.success("Unidad actualizada");
        setOpen(false);
      }
      return result;
    },
    initialState,
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="icon" variant="ghost" aria-label={`Editar ${folio}`}>
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar {folio}</DialogTitle>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          {FIELDS.map((field) => (
            <div key={field.name} className="flex flex-col gap-2">
              <Label htmlFor={`${field.name}-${unitId}`}>{field.label}</Label>
              <Input
                id={`${field.name}-${unitId}`}
                name={field.name}
                defaultValue={complex[field.name] ?? ""}
                required={"required" in field}
              />
            </div>
          ))}
          <div className="flex items-center gap-2">
            <Checkbox id={`inScope-${unitId}`} name="inScope" defaultChecked={inScope} />
            <Label htmlFor={`inScope-${unitId}`}>En alcance</Label>
          </div>
          {state.error && (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          )}
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : "Guardar cambios"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
