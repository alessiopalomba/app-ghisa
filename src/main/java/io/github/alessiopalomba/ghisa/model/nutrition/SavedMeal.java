package io.github.alessiopalomba.ghisa.model.nutrition;

import io.github.alessiopalomba.ghisa.model.UserItemId;
import io.github.alessiopalomba.ghisa.model.dto.nutrition.SavedMealDto;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;

/** A meal to log again (table {@code saved_meal}, ADR 0030). */
@Entity
@Table(name = "saved_meal")
public class SavedMeal {

    @EmbeddedId
    private UserItemId id;

    private String name;

    @ElementCollection
    @CollectionTable(
            name = "saved_meal_item",
            joinColumns = {
                @JoinColumn(name = "user_id", referencedColumnName = "user_id"),
                @JoinColumn(name = "meal_id", referencedColumnName = "id")
            })
    @OrderColumn(name = "item_index")
    private List<SavedMealItem> items = new ArrayList<>();

    /** For JPA only. */
    protected SavedMeal() {}

    public SavedMeal(UserItemId id) {
        this.id = id;
    }

    public void apply(SavedMealDto input) {
        name = input.name();
        items.clear();
        input.items().forEach(item -> items.add(SavedMealItem.of(item)));
    }

    public SavedMealDto toDto() {
        return new SavedMealDto(
                id.id(), name, items.stream().map(SavedMealItem::toDto).toList());
    }
}
