package com.macromate.sync.tables;

import com.macromate.data.ShoppingList;
import com.macromate.data.StoredListPlan;
import com.macromate.sync.rows.ShoppingListRow;
import org.springframework.stereotype.Component;

@Component
public class ShoppingListTable extends KitchenTable<ShoppingList, ShoppingListRow> {
    ShoppingListTable() {
        super(ShoppingList.class, ShoppingListRow.class);
    }

    @Override
    protected String validate(ShoppingListRow row) {
        if (row.name().isBlank()) return "name-required";
        if (row.plans().stream().anyMatch(p -> isMissing(p.mealPlanId()) || !inRange(p.days(), 1, 60))) return "invalid-plan";
        return null;
    }

    @Override
    protected void copy(ShoppingListRow row, ShoppingList e) {
        e.setName(row.name());
        e.setPlans(row.plans().stream().map(p -> new StoredListPlan(p.mealPlanId(), p.days())).toList());
        e.setCheckedKeys(row.checkedKeys());
    }

    @Override
    protected ShoppingListRow toRow(ShoppingList e) {
        return new ShoppingListRow(
                e.getId(),
                e.getName(),
                e.getPlans().stream().map(p -> new ShoppingListRow.ListPlan(p.mealPlanId(), p.days())).toList(),
                e.getCheckedKeys(),
                e.getCreatedBy(),
                e.getKitchenId(),
                e.getCreatedAt(),
                e.getUpdatedAt(),
                e.getDeletedAt(),
                e.getVersion());
    }
}
