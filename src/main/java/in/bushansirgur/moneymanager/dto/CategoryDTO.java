package in.bushansirgur.moneymanager.dto;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class CategoryDTO {

    private Long id;
    private Long profileId;
    @NotBlank(message = "Name is required")
    @Size(max = 255)
    private String name;
    private String icon;
    @Pattern(regexp = "income|expense", message = "Type must be income or expense")
    private String type;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
