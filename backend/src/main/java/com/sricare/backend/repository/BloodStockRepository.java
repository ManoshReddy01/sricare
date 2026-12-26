package com.sricare.backend.repository;

import com.sricare.backend.model.BloodStock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface BloodStockRepository extends JpaRepository<BloodStock, Long> {
    List<BloodStock> findByBloodGroup(String bloodGroup);

    @Query("SELECT s.bloodGroup, SUM(s.unitsAvailable) FROM BloodStock s WHERE s.unitsAvailable IS NOT NULL AND s.unitsAvailable > 0 GROUP BY s.bloodGroup")
    List<Object[]> getStockSummary();
}
