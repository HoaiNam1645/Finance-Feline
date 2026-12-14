"use client";

import { useMemo, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type CategoryOption = {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE" | "BOTH";
  parentId?: string | null;
  level?: number;
};

type CategoryCascadeFilterProps = {
  categories: CategoryOption[];
  value: string;
  onValueChange: (value: string) => void;
};

export function CategoryCascadeFilter({ categories, value, onValueChange }: CategoryCascadeFilterProps) {
  const [rootId, setRootId] = useState("");
  const [groupId, setGroupId] = useState("");

  const categoryById = useMemo(() => new Map(categories.map((category) => [category.id, category])), [categories]);
  const leaves = useMemo(() => categories.filter((category) => category.level === 3), [categories]);
  const groupIds = useMemo(() => new Set(leaves.map((category) => category.parentId).filter(Boolean)), [leaves]);
  const groups = useMemo(
    () => categories.filter((category) => groupIds.has(category.id)).toSorted((a, b) => a.name.localeCompare(b.name, "vi")),
    [categories, groupIds]
  );
  const rootIds = useMemo(() => new Set(groups.map((category) => category.parentId).filter(Boolean)), [groups]);
  const roots = useMemo(
    () => categories.filter((category) => rootIds.has(category.id)).toSorted((a, b) => a.name.localeCompare(b.name, "vi")),
    [categories, rootIds]
  );
  const selectedLeaf = value === "__ALL__" ? null : categoryById.get(value) ?? null;
  const selectedGroup = selectedLeaf?.parentId ? categoryById.get(selectedLeaf.parentId) ?? null : null;
  const selectedRootId = selectedLeaf?.level === 3 && selectedGroup?.parentId ? selectedGroup.parentId : "";
  const effectiveRootId = roots.some((category) => category.id === rootId) ? rootId : selectedRootId;
  const effectiveGroupId = groups.some(
    (category) => category.id === groupId && category.parentId === effectiveRootId
  )
    ? groupId
    : selectedGroup?.parentId === effectiveRootId
      ? selectedGroup.id
      : "";
  const visibleGroups = useMemo(
    () => groups.filter((category) => category.parentId === effectiveRootId),
    [effectiveRootId, groups]
  );
  const visibleLeaves = useMemo(
    () => leaves.filter((category) => category.parentId === effectiveGroupId).toSorted((a, b) => a.name.localeCompare(b.name, "vi")),
    [effectiveGroupId, leaves]
  );

  return (
    <div className="grid w-full gap-2 sm:grid-cols-3">
      <Select
        value={effectiveRootId || "__ALL__"}
        onValueChange={(nextValue) => {
          const nextRootId = nextValue === "__ALL__" ? "" : nextValue;
          setRootId(nextRootId);
          setGroupId("");
          onValueChange("__ALL__");
        }}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Cấp 1" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__ALL__">Tất cả danh mục</SelectItem>
          {roots.map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}
        </SelectContent>
      </Select>

      <Select
        disabled={!effectiveRootId}
        value={effectiveGroupId || undefined}
        onValueChange={(nextValue) => {
          setGroupId(nextValue);
          onValueChange("__ALL__");
        }}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Cấp 2" />
        </SelectTrigger>
        <SelectContent>
          {visibleGroups.map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}
        </SelectContent>
      </Select>

      <Select disabled={!effectiveGroupId} value={value === "__ALL__" ? undefined : value} onValueChange={onValueChange}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Cấp 3" />
        </SelectTrigger>
        <SelectContent>
          {visibleLeaves.map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
