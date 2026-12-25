package in.bushansirgur.moneymanager.dto;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class IncomeDTO {

    private Long id;
    @NotBlank(message = "Name is required")
    @Size(max = 255)
    private String name;
    private String icon;
    private String categoryName;
    @NotNull(message = "Category is required")
    private Long categoryId;
    @NotNull(message = "Amount is required")
    @Positive(message = "Amount must be more than zero")
    @Digits(integer = 15, fraction = 2)
    private BigDecimal amount;
    private LocalDate date;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
