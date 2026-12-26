package com.sricare.backend.service;

import com.sricare.backend.dto.MatchResult;
import com.sricare.backend.model.BloodBank;
import com.sricare.backend.model.BloodStock;
import com.sricare.backend.model.Donor;
import com.sricare.backend.repository.BloodBankRepository;
import com.sricare.backend.repository.BloodStockRepository;
import com.sricare.backend.repository.DonorRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

@Service
public class MatchingService {

    @Autowired
    private DonorRepository donorRepository;

    @Autowired
    private BloodBankRepository bloodBankRepository;

    @Autowired
    private BloodStockRepository bloodStockRepository;

    @Autowired
    private RankService rankService;

    private boolean isDonorEligible(Donor donor) {
        if (donor.getIsAvailable() == null || !donor.getIsAvailable()) return false;
        if (donor.getHasChronicCondition() != null && donor.getHasChronicCondition()) return false;
        if (donor.getLastDonationDate() != null) {
            return donor.getLastDonationDate().isBefore(LocalDate.now().minusMonths(3));
        }
        return true;
    }

    public List<MatchResult> findMatches(String bloodGroup, double latitude, double longitude) {
        List<MatchResult> results = new ArrayList<>();

        List<BloodStock> stocks = bloodStockRepository.findByBloodGroup(bloodGroup);
        for (BloodStock stock : stocks) {
            if (stock.getUnitsAvailable() == null || stock.getUnitsAvailable() <= 0) continue;

            Optional<BloodBank> bankOpt = bloodBankRepository.findById(stock.getBankId());
            if (bankOpt.isEmpty()) continue;
            BloodBank bank = bankOpt.get();
            if (bank.getLatitude() == null || bank.getLongitude() == null) continue;

            double distance = OptiMatchService.haversineKm(latitude, longitude, bank.getLatitude(), bank.getLongitude());
            results.add(new MatchResult(
                    "BLOOD_BANK",
                    bank.getBankId(),
                    bank.getName(),
                    stock.getBloodGroup(),
                    bank.getCity(),
                    bank.getPhone(),
                    distance,
                    stock.getUnitsAvailable(),
                    null,
                    bank.getLatitude(),
                    bank.getLongitude(),
                    null
            ));
        }

        List<Donor> donors = donorRepository.findByBloodGroup(bloodGroup);
        for (Donor donor : donors) {
            if (!isDonorEligible(donor)) continue;
            if (donor.getLatitude() == null || donor.getLongitude() == null) continue;

            double distance = OptiMatchService.haversineKm(latitude, longitude, donor.getLatitude(), donor.getLongitude());
            results.add(new MatchResult(
                    "DONOR",
                    donor.getDonorId(),
                    donor.getFullName(),
                    donor.getBloodGroup(),
                    donor.getCity(),
                    donor.getPhone(),
                    distance,
                    null,
                    donor.getLastDonationDate() != null ? donor.getLastDonationDate().toString() : null,
                    donor.getLatitude(),
                    donor.getLongitude(),
                    rankService.getRank(donor.getDonationCount())
            ));
        }

        results.sort(Comparator.comparingDouble(MatchResult::getDistanceKm));
        return results;
    }
}
